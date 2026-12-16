/**
 * Demo data: one user, two projects and about 60 suggestions spread over the last 8 weeks.
 * Run with `npm run seed`. It wipes only the demo user's own data, then recreates it.
 *
 *   Login: demo@example.com / demo-password-123
 */
import bcrypt from "bcryptjs";

import { connectDB, disconnectDB } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { Project } from "../src/models/Project.js";
import { Suggestion } from "../src/models/Suggestion.js";
import { User } from "../src/models/User.js";

const DEMO = { name: "Demo Developer", email: "demo@example.com", password: "demo-password-123" };

// Small seeded PRNG so every run produces the same data.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => Math.floor(min + rand() * (max - min + 1));

// How each tool tends to behave, so the dashboard shows real differences between tools.
const TOOL_PROFILE = {
  CODE0: { accept: 0.55, edit: 0.35, bug: 0.06 },
  CLAUDE_CODE: { accept: 0.5, edit: 0.35, bug: 0.08 },
  ANTIGRAVITY: { accept: 0.4, edit: 0.35, bug: 0.12 },
  CHATGPT: { accept: 0.3, edit: 0.4, bug: 0.15 },
};

const TASKS = [
  ["FEATURE", "Add pagination to the suggestions list", "src/services/suggestion.service.js"],
  ["FEATURE", "Create the log-suggestion dialog", "client/src/components/log-suggestion-dialog.tsx"],
  ["FEATURE", "Per-tool breakdown table on the dashboard", "client/src/pages/dashboard.tsx"],
  ["BUG_FIX", "Stats returned zeros for a string owner id", "src/services/stats.service.js"],
  ["BUG_FIX", "PATCH skipped cross-field validation", "src/services/suggestion.service.js"],
  ["BUG_FIX", "CORS preflight failed from the Vite dev server", "src/app.js"],
  ["REFACTOR", "Move business rules out of controllers into services", "src/services"],
  ["REFACTOR", "Extract a shared Panel component", "client/src/components/panel.tsx"],
  ["TESTS", "Supertest cases for the bug-flag endpoint", "tests/suggestions.test.js"],
  ["TESTS", "Auth tests for expired and tampered tokens", "tests/auth.test.js"],
  ["DOCS", "Write setup steps in the README", "README.md"],
  ["CONFIG", "Fail fast when required env vars are missing", "src/config/env.js"],
  ["OTHER", "Explain how $facet works in the stats pipeline", ""],
];

const METHODS_BY_TASK = {
  FEATURE: ["MANUAL_TESTING", "CODE_REVIEW"],
  BUG_FIX: ["TESTS", "MANUAL_TESTING"],
  REFACTOR: ["TESTS", "CODE_REVIEW"],
  TESTS: ["TESTS"],
  DOCS: ["CODE_REVIEW"],
  CONFIG: ["MANUAL_TESTING", "DOCS"],
  OTHER: ["DOCS"],
};

function makeSuggestion(owner, project, daysAgo) {
  const tool = pick(Object.keys(TOOL_PROFILE));
  const profile = TOOL_PROFILE[tool];
  const [taskType, title, filePath] = pick(TASKS);

  const roll = rand();
  const decision = roll < profile.accept ? "ACCEPTED" : roll < profile.accept + profile.edit ? "EDITED" : "REJECTED";
  const linesSuggested = taskType === "OTHER" ? 0 : between(5, 120);
  const linesKept = decision === "ACCEPTED" ? linesSuggested : decision === "EDITED" ? Math.round(linesSuggested * (0.4 + rand() * 0.5)) : 0;

  const methods = decision === "REJECTED" ? [] : METHODS_BY_TASK[taskType].filter(() => rand() > 0.3);
  if (decision !== "REJECTED" && methods.length === 0) methods.push(METHODS_BY_TASK[taskType][0]);

  const causedBug = decision !== "REJECTED" && rand() < profile.bug * 2;
  const createdAt = new Date(Date.now() - daysAgo * 86_400_000 - between(0, 86_000) * 1000);

  return {
    owner,
    project,
    tool,
    taskType,
    title,
    prompt: `Help me with: ${title.toLowerCase()}.`,
    summary: `Suggested an approach and code for "${title}".`,
    filePath,
    decision,
    verification: { methods, notes: methods.includes("TESTS") ? "Ran the test suite after applying the change." : "" },
    linesSuggested,
    linesKept,
    causedBug,
    bugNotes: causedBug ? "Edge case missed; found during later testing." : undefined,
    bugFlaggedAt: causedBug ? new Date(createdAt.getTime() + 2 * 86_400_000) : null,
    createdAt,
    updatedAt: createdAt,
  };
}

async function main() {
  await connectDB(env.MONGODB_URI);

  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Suggestion.deleteMany({ owner: existing._id });
    await Project.deleteMany({ owner: existing._id });
    await existing.deleteOne();
  }

  const user = await User.create({
    name: DEMO.name,
    email: DEMO.email,
    passwordHash: await bcrypt.hash(DEMO.password, env.BCRYPT_ROUNDS),
  });

  const projects = await Project.create([
    { owner: user._id, name: "AI Suggestion Ledger", description: "This app, built for the Frigga Cloud assessment.", repoUrl: "https://github.com/svlord5/ai-suggestion-ledger" },
    { owner: user._id, name: "Portfolio site", description: "Personal portfolio and labs." },
  ]);

  const docs = [];
  for (let i = 0; i < 60; i++) {
    const data = makeSuggestion(user._id, pick(projects)._id, between(0, 55));
    // Validate through the model (runs the pre("validate") rules), then insert raw so the backdated createdAt is kept.
    const doc = new Suggestion(data);
    await doc.validate();
    docs.push({ ...doc.toObject(), createdAt: data.createdAt, updatedAt: data.updatedAt, bugFlaggedAt: data.bugFlaggedAt });
  }
  await Suggestion.collection.insertMany(docs);

  console.log(`Seeded ${docs.length} suggestions across ${projects.length} projects.`);
  console.log(`Login: ${DEMO.email} / ${DEMO.password}`);
}

try {
  await main();
} catch (err) {
  console.error("Seeding failed:", err);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
