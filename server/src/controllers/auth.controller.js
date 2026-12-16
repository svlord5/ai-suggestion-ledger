import bcrypt from "bcryptjs";

import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { signToken } from "../utils/token.js";

// Compared against when the email doesn't exist, so a missing account takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", env.BCRYPT_ROUNDS);

export async function register(req, res) {
  const { name, email, password } = req.valid.body;
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  // A duplicate email raises error 11000, which the error middleware turns into 409 DUPLICATE.
  const user = await User.create({ name, email, passwordHash });
  res.status(201).json({ token: signToken(user._id), user });
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  // Same answer for "no such email" and "wrong password", so accounts can't be enumerated.
  if (!user || !ok) throw ApiError.unauthorized("Email or password is incorrect", "INVALID_CREDENTIALS");

  res.json({ token: signToken(user._id), user });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw ApiError.unauthorized("Account no longer exists", "INVALID_TOKEN");
  res.json({ user });
}
