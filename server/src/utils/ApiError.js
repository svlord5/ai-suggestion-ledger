/**
 * An error with an HTTP status and a stable machine-readable code.
 * The error middleware turns it into { error: { code, message, fields? } }.
 */
export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    if (fields) this.fields = fields;
  }

  static badRequest(message, fields, code = "BAD_REQUEST") {
    return new ApiError(400, code, message, fields);
  }

  static unauthorized(message = "Authentication required", code = "UNAUTHORIZED") {
    return new ApiError(401, code, message);
  }

  static notFound(message = "Not found", code = "NOT_FOUND") {
    return new ApiError(404, code, message);
  }

  static conflict(message, code = "CONFLICT", fields) {
    return new ApiError(409, code, message, fields);
  }
}
