import { matchedData, validationResult } from "express-validator";

import { ApiError } from "../utils/ApiError.js";

/**
 * Runs a list of express-validator chains, then either:
 *  - fails with 400 and a { field: message } map (first message per field), or
 *  - stores the allowlisted, sanitised values on req.valid.body / req.valid.query.
 *
 * Controllers read only req.valid, never req.body, so unknown fields (owner, _id, causedBug, ...) are dropped.
 */
export function validate(chains) {
  return async (req, _res, next) => {
    for (const chain of chains) await chain.run(req);

    const result = validationResult(req);
    if (!result.isEmpty()) {
      const fields = {};
      for (const err of result.array()) {
        const key = err.type === "field" ? err.path : "_";
        fields[key] ??= err.msg;
      }
      return next(ApiError.badRequest("Some fields are invalid", fields, "VALIDATION_ERROR"));
    }

    req.valid = {
      body: matchedData(req, { locations: ["body"], includeOptionals: false }),
      query: matchedData(req, { locations: ["query"], includeOptionals: false }),
    };
    return next();
  };
}
