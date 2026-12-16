import mongoose from "mongoose";

import { ApiError } from "../utils/ApiError.js";

/** A malformed :id can't match anything, so answer 404 before it reaches Mongoose (which would throw a CastError). */
export function validateObjectId(param = "id") {
  return (req, _res, next) => {
    if (!mongoose.isValidObjectId(req.params[param])) return next(ApiError.notFound());
    return next();
  };
}
