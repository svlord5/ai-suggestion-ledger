import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

import app from "../src/app.js";

let mongo;

/** Start an in-memory MongoDB and build every index (the $text search and unique email need them). */
export async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function clearDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export const api = () => request(app);

let counter = 0;

/** Registers a fresh user and returns { token, user, auth } where auth is the header value. */
export async function registerUser(overrides = {}) {
  counter += 1;
  const body = { name: "Test User", email: `user${counter}@example.com`, password: "password123", ...overrides };
  const res = await api().post("/api/auth/register").send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...res.body, auth: `Bearer ${res.body.token}` };
}

export async function createProject(auth, name = "Project") {
  const res = await api().post("/api/projects").set("Authorization", auth).send({ name });
  if (res.status !== 201) throw new Error(`project failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

/** A valid suggestion body; override any field. */
export function suggestionBody(project, overrides = {}) {
  return {
    project,
    tool: "CODE0",
    taskType: "FEATURE",
    title: "Add pagination",
    decision: "ACCEPTED",
    verification: { methods: ["TESTS"] },
    linesSuggested: 20,
    linesKept: 20,
    ...overrides,
  };
}
