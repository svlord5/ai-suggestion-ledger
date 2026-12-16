import mongoose from "mongoose";

import { Suggestion } from "../models/Suggestion.js";

export const STATS_TIMEZONE = "Asia/Kolkata";

const isKept = { $in: ["$decision", ["ACCEPTED", "EDITED"]] };
const countIf = (cond) => ({ $sum: { $cond: [cond, 1, 0] } });

/** The same counters for the totals, per tool and per task type. Rates are worked out in JS afterwards. */
const COUNTERS = {
  count: { $sum: 1 },
  accepted: countIf({ $eq: ["$decision", "ACCEPTED"] }),
  edited: countIf({ $eq: ["$decision", "EDITED"] }),
  rejected: countIf({ $eq: ["$decision", "REJECTED"] }),
  bugs: countIf({ $eq: ["$causedBug", true] }),
  tested: countIf({ $and: [isKept, { $in: ["TESTS", { $ifNull: ["$verification.methods", []] }] }] }),
  linesSuggested: { $sum: "$linesSuggested" },
  linesKept: { $sum: "$linesKept" },
};

/**
 * One round trip for the whole dashboard, using $facet.
 * The owner id must be an ObjectId: aggregation does not cast types the way find() does,
 * so matching on the string would silently return no rows.
 */
export async function getStats(ownerId, { project } = {}) {
  const match = { owner: new mongoose.Types.ObjectId(ownerId) };
  if (project) match.project = new mongoose.Types.ObjectId(project);

  const [result] = await Suggestion.aggregate([
    { $match: match },
    {
      $facet: {
        totals: [{ $group: { _id: null, ...COUNTERS } }],
        byTool: [{ $group: { _id: "$tool", ...COUNTERS } }, { $sort: { count: -1, _id: 1 } }],
        byTaskType: [{ $group: { _id: "$taskType", ...COUNTERS } }, { $sort: { count: -1, _id: 1 } }],
        weekly: [
          {
            $group: {
              _id: { $dateTrunc: { date: "$createdAt", unit: "week", startOfWeek: "monday", timezone: STATS_TIMEZONE } },
              count: { $sum: 1 },
              accepted: COUNTERS.accepted,
              edited: COUNTERS.edited,
              rejected: COUNTERS.rejected,
            },
          },
          { $sort: { _id: 1 } },
        ],
        recentBugs: [
          { $match: { causedBug: true } },
          { $sort: { bugFlaggedAt: -1 } },
          { $limit: 5 },
          { $project: { title: 1, tool: 1, taskType: 1, bugNotes: 1, bugFlaggedAt: 1 } },
        ],
      },
    },
  ]);

  return {
    totals: withRates(result.totals[0] ?? emptyCounters()),
    byTool: result.byTool.map(({ _id, ...c }) => ({ key: _id, ...withRates(c) })),
    byTaskType: result.byTaskType.map(({ _id, ...c }) => ({ key: _id, ...withRates(c) })),
    weekly: fillWeeks(result.weekly),
    recentBugs: result.recentBugs,
    timezone: STATS_TIMEZONE,
  };
}

/** Percentage with one decimal, or null when there is nothing to divide by (shown as "—", never NaN or 0). */
export function rate(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
}

/**
 * Rates use deliberate denominators:
 *  - acceptance/edit/rejection: all suggestions
 *  - bug rate and tested rate: accepted + edited only, since rejected code never shipped
 *  - kept ratio: total lines kept / total lines suggested (not an average of per-row ratios)
 */
export function withRates({ _id, ...c }) {
  const kept = c.accepted + c.edited;
  return {
    ...c,
    acceptanceRate: rate(c.accepted, c.count),
    editRate: rate(c.edited, c.count),
    rejectionRate: rate(c.rejected, c.count),
    bugRate: rate(c.bugs, kept),
    testedRate: rate(c.tested, kept),
    keptRatio: rate(c.linesKept, c.linesSuggested),
  };
}

function emptyCounters() {
  return Object.fromEntries(Object.keys(COUNTERS).map((k) => [k, 0]));
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Inserts zero rows for weeks with no suggestions, so the chart has no gaps. */
export function fillWeeks(rows) {
  if (rows.length === 0) return [];
  const byTime = new Map(rows.map((r) => [new Date(r._id).getTime(), r]));
  const first = new Date(rows[0]._id).getTime();
  const last = new Date(rows.at(-1)._id).getTime();

  const out = [];
  for (let t = first; t <= last; t += WEEK_MS) {
    const row = byTime.get(t);
    out.push({
      week: new Date(t).toISOString(),
      count: row?.count ?? 0,
      accepted: row?.accepted ?? 0,
      edited: row?.edited ?? 0,
      rejected: row?.rejected ?? 0,
    });
  }
  return out;
}
