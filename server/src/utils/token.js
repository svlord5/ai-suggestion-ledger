import jwt from "jsonwebtoken";

import { env } from "../config/env.js";

// Pin the algorithm on both sides so a token signed with "none" or another algorithm is rejected.
const ALGORITHM = "HS256";

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, { algorithm: ALGORITHM, expiresIn: env.JWT_EXPIRES_IN });
}

/** Returns the user id from a valid token. Throws on expired, malformed or tampered tokens. */
export function verifyToken(token) {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
  if (!payload?.sub) throw new Error("Token has no subject");
  return payload.sub;
}
