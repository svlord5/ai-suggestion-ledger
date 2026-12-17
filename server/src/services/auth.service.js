import bcrypt from "bcryptjs";

import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { signToken } from "../utils/token.js";

// Compared against when the email doesn't exist, so a missing account takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", env.BCRYPT_ROUNDS);

/** Creates the account and returns { token, user }. A duplicate email raises error 11000 → 409 DUPLICATE. */
export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });
  return { token: signToken(user._id), user };
}

/** Returns { token, user }, or 401 with the same message for an unknown email and a wrong password. */
export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  // Same answer for "no such email" and "wrong password", so accounts can't be enumerated.
  if (!user || !ok) throw ApiError.unauthorized("Email or password is incorrect", "INVALID_CREDENTIALS");

  return { token: signToken(user._id), user };
}

/** The signed-in user. A valid token for a deleted account is treated as an invalid token. */
export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.unauthorized("Account no longer exists", "INVALID_TOKEN");
  return user;
}
