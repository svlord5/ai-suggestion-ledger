import { Suggestion } from "../models/Suggestion.js";
import { ApiError } from "../utils/ApiError.js";
import { getOwnedProject } from "./project.service.js";

/** Fields a client may set directly. Owner and the bug fields are deliberately absent. */
const EDITABLE = ["project", "tool", "taskType", "title", "prompt", "summary", "filePath", "decision", "linesSuggested", "linesKept"];

// _id breaks ties: MongoDB doesn't order equal values consistently between skip/limit pages,
// so without it a page can repeat rows from the previous page and skip others.
const SORT_FIELDS = {
  "-createdAt": { createdAt: -1, _id: -1 },
  createdAt: { createdAt: 1, _id: 1 },
  title: { title: 1, _id: 1 },
  "-title": { title: -1, _id: -1 },
  "-linesSuggested": { linesSuggested: -1, _id: -1 },
};

export async function listSuggestions(ownerId, query) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;

  const filter = { owner: ownerId };
  for (const key of ["project", "tool", "taskType", "decision"]) {
    if (query[key]) filter[key] = query[key];
  }
  if (query.causedBug) filter.causedBug = query.causedBug === "true";
  if (query.q) filter.$text = { $search: query.q };

  const [items, total] = await Promise.all([
    Suggestion.find(filter)
      .sort(SORT_FIELDS[query.sort] ?? SORT_FIELDS["-createdAt"])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("project", "name")
      .lean({ versionKey: false }),
    Suggestion.countDocuments(filter),
  ]);

  return { items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getSuggestion(ownerId, id) {
  const suggestion = await Suggestion.findOne({ _id: id, owner: ownerId }).populate("project", "name");
  if (!suggestion) throw ApiError.notFound("Suggestion not found");
  return suggestion;
}

export async function createSuggestion(ownerId, data) {
  await getOwnedProject(ownerId, data.project);
  const suggestion = new Suggestion({ ...pick(data), verification: verificationFrom(data), owner: ownerId });
  await suggestion.save();
  return suggestion.populate("project", "name");
}

/**
 * PATCH loads the full document, assigns the allowed fields and calls save(), so the cross-field
 * rules in the model's pre("validate") hook always see the whole document, not just the changed fields.
 */
export async function updateSuggestion(ownerId, id, data) {
  const suggestion = await getSuggestion(ownerId, id);

  if (data.project && String(data.project) !== String(suggestion.project._id)) {
    await getOwnedProject(ownerId, data.project);
  }
  if (data.decision === "REJECTED" && suggestion.causedBug) {
    throw ApiError.conflict("This suggestion is flagged as causing a bug. Remove the flag before marking it rejected.", "UNFLAG_FIRST");
  }

  suggestion.set(pick(data));
  if (data.verification) {
    const current = suggestion.verification ?? {};
    suggestion.set("verification", {
      methods: data.verification.methods ?? current.methods ?? [],
      notes: data.verification.notes !== undefined ? data.verification.notes : current.notes,
    });
  }

  await suggestion.save();
  return suggestion.populate("project", "name");
}

/** Flag or unflag. Flagging twice keeps the first bugFlaggedAt; unflagging clears the notes and date (model hook). */
export async function setBugFlag(ownerId, id, { causedBug, bugNotes }) {
  const suggestion = await getSuggestion(ownerId, id);

  if (causedBug && suggestion.decision === "REJECTED") {
    throw ApiError.conflict("Only accepted or edited suggestions can be flagged as causing a bug.", "BUG_ON_REJECTED");
  }

  suggestion.causedBug = causedBug;
  if (causedBug && bugNotes !== undefined) suggestion.bugNotes = bugNotes;

  await suggestion.save();
  return suggestion;
}

export async function deleteSuggestion(ownerId, id) {
  const { deletedCount } = await Suggestion.deleteOne({ _id: id, owner: ownerId });
  if (!deletedCount) throw ApiError.notFound("Suggestion not found");
}

function pick(data) {
  return Object.fromEntries(EDITABLE.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
}

function verificationFrom(data) {
  return { methods: data.verification?.methods ?? [], notes: data.verification?.notes };
}
