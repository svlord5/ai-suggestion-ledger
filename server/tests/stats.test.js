import { fillWeeks, rate, withRates } from "../src/services/stats.service.js";
import { api, clearDb, createProject, registerUser, startDb, stopDb, suggestionBody } from "./helpers.js";

describe("rate helpers (no database)", () => {
  test("rate returns one decimal and null instead of dividing by zero", () => {
    expect(rate(1, 3)).toBe(33.3);
    expect(rate(0, 0)).toBeNull();
  });

  test("bug rate uses accepted + edited as the denominator, not all suggestions", () => {
    const r = withRates({ count: 4, accepted: 1, edited: 1, rejected: 2, bugs: 1, tested: 1, linesSuggested: 40, linesKept: 10 });

    expect(r.bugRate).toBe(50);
    expect(r.acceptanceRate).toBe(25);
    expect(r.keptRatio).toBe(25);
  });

  test("fillWeeks inserts empty weeks between active ones", () => {
    const week = 7 * 24 * 60 * 60 * 1000;
    const start = Date.UTC(2026, 10, 29, 18, 30); // Monday 30 Nov 2026, 00:00 in Asia/Kolkata
    const rows = [
      { _id: new Date(start), count: 2, accepted: 1, edited: 1, rejected: 0 },
      { _id: new Date(start + 2 * week), count: 1, accepted: 0, edited: 0, rejected: 1 },
    ];

    const filled = fillWeeks(rows);
    expect(filled.map((w) => w.count)).toEqual([2, 0, 1]);
  });
});

describe("GET /api/stats", () => {
  beforeAll(startDb);
  afterEach(clearDb);
  afterAll(stopDb);

  test("computes totals and per-tool rates for the caller only", async () => {
    const { auth } = await registerUser();
    const project = await createProject(auth);
    const post = (overrides) => api().post("/api/suggestions").set("Authorization", auth).send(suggestionBody(project._id, overrides));

    const accepted = await post({ tool: "CODE0" });
    await post({ tool: "CODE0", decision: "EDITED", verification: { methods: ["CODE_REVIEW"] }, linesKept: 10 });
    await post({ tool: "CHATGPT", decision: "REJECTED", verification: { methods: [] }, linesKept: 0 });
    await api().patch(`/api/suggestions/${accepted.body._id}/bug`).set("Authorization", auth).send({ causedBug: true });

    // Another user's data must not leak into these stats.
    const stranger = await registerUser();
    const theirs = await createProject(stranger.auth);
    await api().post("/api/suggestions").set("Authorization", stranger.auth).send(suggestionBody(theirs._id));

    const res = await api().get("/api/stats").set("Authorization", auth);
    expect(res.status).toBe(200);

    const { totals, byTool, weekly } = res.body;
    // If the owner id were matched as a string, aggregation would return all zeros here.
    expect(totals.count).toBe(3);
    expect(totals.acceptanceRate).toBe(33.3);
    expect(totals.bugRate).toBe(50); // 1 bug / (1 accepted + 1 edited)
    expect(totals.testedRate).toBe(50); // only the accepted one was verified by tests

    const code0 = byTool.find((t) => t.key === "CODE0");
    const chatgpt = byTool.find((t) => t.key === "CHATGPT");
    expect(code0.count).toBe(2);
    expect(chatgpt.bugRate).toBeNull(); // nothing kept, so no denominator
    expect(weekly.at(-1).count).toBe(3);
  });

  test("returns empty stats for a new user", async () => {
    const { auth } = await registerUser();
    const res = await api().get("/api/stats").set("Authorization", auth);

    expect(res.status).toBe(200);
    expect(res.body.totals.count).toBe(0);
    expect(res.body.totals.acceptanceRate).toBeNull();
    expect(res.body.weekly).toEqual([]);
  });
});
