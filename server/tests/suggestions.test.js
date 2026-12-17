import mongoose from "mongoose";

import { errorHandler } from "../src/middleware/error.js";
import { Suggestion } from "../src/models/Suggestion.js";
import { api, clearDb, createProject, registerUser, startDb, stopDb, suggestionBody } from "./helpers.js";

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);

async function setup() {
  const owner = await registerUser();
  const project = await createProject(owner.auth);
  return { ...owner, project };
}

const post = (auth, body) => api().post("/api/suggestions").set("Authorization", auth).send(body);

describe("creating suggestions", () => {
  test("creates a valid suggestion", async () => {
    const { auth, project } = await setup();
    const res = await post(auth, suggestionBody(project._id));

    expect(res.status).toBe(201);
    expect(res.body.project.name).toBe("Project");
    expect(res.body.causedBug).toBe(false);
  });

  test("requires a token", async () => {
    const { project } = await setup();
    const res = await api().post("/api/suggestions").send(suggestionBody(project._id));

    expect(res.status).toBe(401);
  });

  test("an accepted suggestion with no verification method is a 400", async () => {
    const { auth, project } = await setup();
    const res = await post(auth, suggestionBody(project._id, { verification: { methods: [] } }));

    expect(res.status).toBe(400);
    expect(res.body.error.fields["verification.methods"]).toBeDefined();
  });

  test("a rejected suggestion needs no verification", async () => {
    const { auth, project } = await setup();
    const res = await post(auth, suggestionBody(project._id, { decision: "REJECTED", verification: { methods: [] }, linesKept: 0 }));

    expect(res.status).toBe(201);
  });

  test("lines kept cannot exceed lines suggested, and decimals are rejected", async () => {
    const { auth, project } = await setup();
    const tooMany = await post(auth, suggestionBody(project._id, { linesSuggested: 10, linesKept: 11 }));
    const decimal = await post(auth, suggestionBody(project._id, { linesSuggested: 3.5 }));

    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.fields.linesKept).toBeDefined();
    expect(decimal.status).toBe(400);
  });

  test("ignores fields the client must not set (owner, causedBug)", async () => {
    const { auth, project } = await setup();
    const other = await registerUser();
    const res = await post(auth, suggestionBody(project._id, { owner: other.user._id, causedBug: true }));

    expect(res.status).toBe(201);
    expect(res.body.owner).not.toBe(other.user._id);
    expect(res.body.causedBug).toBe(false);
  });

  test("cannot create a suggestion in someone else's project", async () => {
    const { auth } = await setup();
    const stranger = await registerUser();
    const theirProject = await createProject(stranger.auth, "Theirs");
    const res = await post(auth, suggestionBody(theirProject._id));

    expect(res.status).toBe(404);
  });
});

describe("reading, filtering and ownership", () => {
  test("another user's suggestion is a 404", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    const stranger = await registerUser();
    const res = await api().get(`/api/suggestions/${created.body._id}`).set("Authorization", stranger.auth);

    expect(res.status).toBe(404);
  });

  test("a malformed id is a 404, not a 500", async () => {
    const { auth } = await setup();
    const res = await api().get("/api/suggestions/not-an-id").set("Authorization", auth);

    expect(res.status).toBe(404);
  });

  test("filters, searches and paginates", async () => {
    const { auth, project } = await setup();
    await post(auth, suggestionBody(project._id, { tool: "CODE0", title: "Pagination helper" }));
    await post(auth, suggestionBody(project._id, { tool: "CHATGPT", title: "Login form" }));
    await post(auth, suggestionBody(project._id, { tool: "CHATGPT", title: "Stats pipeline" }));

    const byTool = await api().get("/api/suggestions?tool=CHATGPT&limit=1").set("Authorization", auth);
    expect(byTool.status).toBe(200);
    expect(byTool.body.total).toBe(2);
    expect(byTool.body.items).toHaveLength(1);
    expect(byTool.body.totalPages).toBe(2);

    const search = await api().get("/api/suggestions?q=pagination").set("Authorization", auth);
    expect(search.body.items.map((s) => s.title)).toEqual(["Pagination helper"]);
  });

  test.each(["title", "-linesSuggested"])("paging by %s returns every row exactly once when sort values tie", async (sort) => {
    const { auth, project } = await setup();
    const created = [];
    for (let i = 0; i < 7; i++) {
      const res = await post(auth, suggestionBody(project._id, { title: "Same title", linesSuggested: 20, linesKept: 20 }));
      created.push(res.body._id);
    }

    const seen = [];
    for (let page = 1; page <= 4; page++) {
      const res = await api().get(`/api/suggestions?sort=${sort}&limit=2&page=${page}`).set("Authorization", auth);
      expect(res.status).toBe(200);
      seen.push(...res.body.items.map((s) => s._id));
    }

    // No row repeated on a later page, none skipped.
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
    expect([...seen].sort()).toEqual([...created].sort());
  });

  test("rejects operator injection and unknown filter values", async () => {
    const { auth } = await setup();
    const injected = await api().get("/api/suggestions?tool[$ne]=x").set("Authorization", auth);
    const unknown = await api().get("/api/suggestions?tool=VIM").set("Authorization", auth);

    // Express 5's simple query parser keeps "tool[$ne]" as a literal key, which isn't an allowed filter,
    // so it is ignored rather than turned into a MongoDB operator.
    expect(injected.status).toBe(200);
    expect(unknown.status).toBe(400);
  });
});

describe("updating (PATCH keeps the cross-field rules)", () => {
  test("changing a rejected suggestion to accepted without verification is a 400", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id, { decision: "REJECTED", verification: { methods: [] }, linesKept: 0 }));
    const res = await api().patch(`/api/suggestions/${created.body._id}`).set("Authorization", auth).send({ decision: "ACCEPTED" });

    expect(res.status).toBe(400);
    expect(res.body.error.fields["verification.methods"]).toBeDefined();
  });

  test("emptying the methods of an accepted suggestion is a 400", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    const res = await api().patch(`/api/suggestions/${created.body._id}`).set("Authorization", auth).send({ verification: { methods: [] } });

    expect(res.status).toBe(400);
  });

  test("a valid partial update works and keeps other fields", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    const res = await api().patch(`/api/suggestions/${created.body._id}`).set("Authorization", auth).send({ title: "Renamed" });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Renamed");
    expect(res.body.verification.methods).toEqual(["TESTS"]);
  });
});

describe("bug flag", () => {
  const flag = (auth, id, body) => api().patch(`/api/suggestions/${id}/bug`).set("Authorization", auth).send(body);

  test("flags an accepted suggestion and keeps the first flag time", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));

    const first = await flag(auth, created.body._id, { causedBug: true, bugNotes: "Off by one" });
    expect(first.status).toBe(200);
    expect(first.body.bugFlaggedAt).toEqual(expect.any(String));

    const again = await flag(auth, created.body._id, { causedBug: true });
    expect(again.body.bugFlaggedAt).toBe(first.body.bugFlaggedAt);
  });

  test("unflagging clears the notes and date", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    await flag(auth, created.body._id, { causedBug: true, bugNotes: "Off by one" });
    const res = await flag(auth, created.body._id, { causedBug: false });

    expect(res.body.causedBug).toBe(false);
    expect(res.body.bugNotes).toBeUndefined();
    expect(res.body.bugFlaggedAt).toBeNull();
  });

  test("flagging a rejected suggestion is a 409", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id, { decision: "REJECTED", verification: { methods: [] }, linesKept: 0 }));
    const res = await flag(auth, created.body._id, { causedBug: true });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("BUG_ON_REJECTED");
  });

  test("rejecting a flagged suggestion is a 409 (unflag first)", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    await flag(auth, created.body._id, { causedBug: true });
    const res = await api().patch(`/api/suggestions/${created.body._id}`).set("Authorization", auth).send({ decision: "REJECTED", linesKept: 0 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("UNFLAG_FIRST");
  });

  test('a string "true" is rejected rather than guessed', async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    const res = await flag(auth, created.body._id, { causedBug: "true" });

    expect(res.status).toBe(400);
  });
});

describe("concurrent edits", () => {
  // Two requests (e.g. two tabs) each load the same ACCEPTED suggestion, check the rules against
  // their own copy, then save only their own fields. Without a version check the result is
  // REJECTED + causedBug, which the rules forbid.
  test("a stale bug flag cannot land on a suggestion another request just rejected", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));

    const rejecting = await Suggestion.findById(created.body._id);
    const flagging = await Suggestion.findById(created.body._id);

    rejecting.set({ decision: "REJECTED", linesKept: 0 });
    await rejecting.save();

    flagging.causedBug = true;
    await expect(flagging.save()).rejects.toBeInstanceOf(mongoose.Error.VersionError);

    const stored = await Suggestion.findById(created.body._id).lean();
    expect(stored.decision).toBe("REJECTED");
    expect(stored.causedBug).toBe(false);
  });

  test("a version conflict is a 409 CONFLICT in the standard error shape", async () => {
    const { auth, project } = await setup();
    const created = await post(auth, suggestionBody(project._id));
    const doc = await Suggestion.findById(created.body._id);

    let status;
    let body;
    const res = { status: (s) => ((status = s), res), json: (b) => ((body = b), res) };
    errorHandler(new mongoose.Error.VersionError(doc, 0, ["causedBug"]), {}, res, () => {});

    expect(status).toBe(409);
    expect(body.error.code).toBe("CONFLICT");
    expect(body.error.message).toMatch(/reload/i);
  });
});

describe("projects", () => {
  test("deleting a project deletes its suggestions", async () => {
    const { auth, project } = await setup();
    await post(auth, suggestionBody(project._id));
    const del = await api().delete(`/api/projects/${project._id}`).set("Authorization", auth);
    const list = await api().get("/api/suggestions").set("Authorization", auth);

    expect(del.status).toBe(204);
    expect(list.body.total).toBe(0);
  });

  test("project names are unique per user, case-insensitive", async () => {
    const { auth } = await setup();
    const res = await api().post("/api/projects").set("Authorization", auth).send({ name: "PROJECT" });

    expect(res.status).toBe(409);
  });
});
