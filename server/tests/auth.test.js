import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { User } from "../src/models/User.js";
import { api, clearDb, registerUser, startDb, stopDb } from "./helpers.js";

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);

describe("POST /api/auth/register", () => {
  test("creates a user and returns a token without the password hash", async () => {
    const res = await api().post("/api/auth/register").send({ name: "Suraj", email: "  Suraj@Example.com ", password: "password123" });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe("suraj@example.com");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test("rejects a duplicate email (case-insensitive) with 409", async () => {
    await registerUser({ email: "dup@example.com" });
    const res = await api().post("/api/auth/register").send({ name: "Again", email: "DUP@example.com", password: "password123" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE");
    expect(res.body.error.fields).toEqual({ email: "already exists" });
  });

  test("validates name, email and password length with per-field messages", async () => {
    const res = await api().post("/api/auth/register").send({ name: "", email: "not-an-email", password: "short" });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(["email", "name", "password"]);
  });

  test("rejects passwords over bcrypt's 72-byte limit", async () => {
    const res = await api().post("/api/auth/register").send({ name: "Long", email: "long@example.com", password: "a".repeat(73) });

    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toMatch(/72/);
  });

  test("stores a bcrypt hash, never the password itself", async () => {
    const { user } = await registerUser({ email: "hash@example.com", password: "password123" });
    const stored = await User.findById(user._id).select("+passwordHash");

    expect(stored.passwordHash).not.toBe("password123");
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(await bcrypt.compare("password123", stored.passwordHash)).toBe(true);
  });
});

describe("POST /api/auth/login", () => {
  test("returns a token for correct credentials", async () => {
    await registerUser({ email: "login@example.com", password: "password123" });
    const res = await api().post("/api/auth/login").send({ email: "LOGIN@example.com", password: "password123" });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  test("gives the same 401 for a wrong password and an unknown email", async () => {
    await registerUser({ email: "known@example.com" });
    const wrongPassword = await api().post("/api/auth/login").send({ email: "known@example.com", password: "wrong-password" });
    const unknownEmail = await api().post("/api/auth/login").send({ email: "nobody@example.com", password: "wrong-password" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  test('rejects a MongoDB operator as the email ({"$ne": ""}) with 400', async () => {
    // A real user exists, so if the operator reached findOne it would match them.
    await registerUser({ email: "victim@example.com", password: "password123" });
    const res = await api().post("/api/auth/login").send({ email: { $ne: "" }, password: "password123" });

    expect(res.status).toBe(400);
    expect(res.body.error.fields.email).toBeDefined();
    expect(res.body.token).toBeUndefined();
  });
});

describe("GET /api/auth/me", () => {
  test("returns the current user", async () => {
    const { auth, user } = await registerUser();
    const res = await api().get("/api/auth/me").set("Authorization", auth);

    expect(res.status).toBe(200);
    expect(res.body.user._id).toBe(user._id);
  });

  test.each([
    ["no header", undefined],
    ["wrong scheme", "Token abc"],
    ["malformed token", "Bearer not.a.jwt"],
    ["wrong secret", `Bearer ${jwt.sign({ sub: "507f1f77bcf86cd799439011" }, "some-other-secret")}`],
    ["expired token", `Bearer ${jwt.sign({ sub: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET, { expiresIn: -10 })}`],
    ["alg none", `Bearer ${jwt.sign({ sub: "507f1f77bcf86cd799439011" }, "", { algorithm: "none" })}`],
  ])("returns 401 for %s", async (_label, header) => {
    const req = api().get("/api/auth/me");
    if (header) req.set("Authorization", header);
    const res = await req;

    expect(res.status).toBe(401);
  });

  test("returns 401 for an HS512 token signed with the right secret for a real user", async () => {
    // The user exists and the secret is right, so only the HS256 pin in verifyToken can reject this.
    // (jsonwebtoken accepts HS256/384/512 by default for a string secret.)
    const { user } = await registerUser();
    const token = jwt.sign({ sub: user._id }, process.env.JWT_SECRET, { algorithm: "HS512", expiresIn: "1h" });
    const res = await api().get("/api/auth/me").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_TOKEN");
  });

  test("returns 401 for a valid token whose user was deleted", async () => {
    const { auth, user } = await registerUser();
    await User.deleteOne({ _id: user._id });
    const res = await api().get("/api/auth/me").set("Authorization", auth);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_TOKEN");
  });
});
