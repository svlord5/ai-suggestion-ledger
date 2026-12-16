import { ApiError } from "../utils/ApiError.js";
import { verifyToken } from "../utils/token.js";

/** Requires "Authorization: Bearer <jwt>" and sets req.user = { id }. */
export function requireAuth(req, _res, next) {
  const header = req.get("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return next(ApiError.unauthorized("Authentication required"));
  }

  try {
    req.user = { id: verifyToken(token) };
    return next();
  } catch {
    // Same answer for expired, malformed and tampered tokens: don't help an attacker tell them apart.
    return next(ApiError.unauthorized("Invalid or expired token", "INVALID_TOKEN"));
  }
}
