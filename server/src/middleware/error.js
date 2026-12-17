import mongoose from "mongoose";

import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

/** Every error response has this one shape: { error: { code, message, fields? } } */
function send(res, status, code, message, fields) {
  const error = { code, message };
  if (fields && Object.keys(fields).length) error.fields = fields;
  return res.status(status).json({ error });
}

/** Mounted after all routers: nothing matched. */
export function notFound(req, res) {
  return send(res, 404, "ROUTE_NOT_FOUND", `No route for ${req.method} ${req.originalUrl}`);
}

// Express recognises an error handler by its four parameters, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof ApiError) {
    return send(res, err.status, err.code, err.message, err.fields);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([path, e]) => [path, e.message]));
    return send(res, 400, "VALIDATION_ERROR", "Some fields are invalid", fields);
  }

  // optimisticConcurrency: someone else saved this document after we loaded it.
  if (err instanceof mongoose.Error.VersionError) {
    return send(res, 409, "CONFLICT", "This suggestion was changed by another request. Reload and try again.");
  }

  if (err instanceof mongoose.Error.CastError) {
    return send(res, 404, "NOT_FOUND", "Not found");
  }

  if (err?.code === 11000) {
    // Field names only: never echo the duplicate value (e.g. someone's email) back.
    const fields = Object.fromEntries(Object.keys(err.keyValue ?? err.keyPattern ?? {}).map((k) => [k, "already exists"]));
    return send(res, 409, "DUPLICATE", "A record with this value already exists", fields);
  }

  // express.json() / body-parser errors
  if (err?.type === "entity.parse.failed") {
    return send(res, 400, "INVALID_JSON", "Request body is not valid JSON");
  }
  if (err?.type === "entity.too.large") {
    return send(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large");
  }

  console.error(err);
  return send(res, 500, "INTERNAL_ERROR", env.isProd ? "Something went wrong" : err?.message || "Something went wrong");
}
