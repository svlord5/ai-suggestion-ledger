import { body, query } from "express-validator";

import { DECISIONS, TASK_TYPES, TOOLS, VERIFICATION_METHODS } from "../constants/enums.js";

const MAX_LINES = 100_000;

const oneOf = (values) => `Must be one of: ${values.join(", ")}`;

const lines = (field, label) =>
  body(field)
    .isInt({ min: 0, max: MAX_LINES }).withMessage(`${label} must be a whole number between 0 and ${MAX_LINES}`)
    .toInt();

const text = (field, max) => body(field).optional({ values: "null" }).isString().withMessage("Must be text").trim().isLength({ max }).withMessage(`Must be at most ${max} characters`);

/** Fields shared by create and update. `required` is false for PATCH, where every field is optional. */
function suggestionFields(required) {
  const req = (chain) => (required ? chain : chain.optional());
  return [
    req(body("project").isMongoId().withMessage("Project is required")),
    req(body("tool").isIn(TOOLS).withMessage(oneOf(TOOLS))),
    req(body("taskType").isIn(TASK_TYPES).withMessage(oneOf(TASK_TYPES))),
    req(body("title").isString().withMessage("Title is required").trim().isLength({ min: 1, max: 140 }).withMessage("Title must be 1-140 characters")),
    text("prompt", 10_000),
    text("summary", 5_000),
    text("filePath", 500),
    req(body("decision").isIn(DECISIONS).withMessage(oneOf(DECISIONS))),
    body("verification").optional().isObject().withMessage("Verification must be an object"),
    body("verification.methods").optional().isArray({ max: VERIFICATION_METHODS.length }).withMessage("Methods must be a list"),
    body("verification.methods.*").isIn(VERIFICATION_METHODS).withMessage(oneOf(VERIFICATION_METHODS)),
    text("verification.notes", 2_000),
    req(lines("linesSuggested", "Lines suggested")),
    req(lines("linesKept", "Lines kept")),
  ];
}

export const createSuggestionRules = suggestionFields(true);

export const updateSuggestionRules = suggestionFields(false);

export const bugRules = [
  // Strict boolean: the string "true" is rejected rather than guessed at.
  body("causedBug").custom((v) => typeof v === "boolean").withMessage("causedBug must be true or false"),
  text("bugNotes", 2_000),
];

export const SORTS = Object.freeze(["-createdAt", "createdAt", "title", "-title", "-linesSuggested"]);

export const listSuggestionRules = [
  query("project").optional().isMongoId().withMessage("Invalid project id"),
  query("tool").optional().isIn(TOOLS).withMessage(oneOf(TOOLS)),
  query("taskType").optional().isIn(TASK_TYPES).withMessage(oneOf(TASK_TYPES)),
  query("decision").optional().isIn(DECISIONS).withMessage(oneOf(DECISIONS)),
  query("causedBug").optional().isIn(["true", "false"]).withMessage("causedBug must be true or false"),
  query("q").optional().isString().trim().isLength({ max: 200 }).withMessage("Search is too long"),
  query("page").optional().isInt({ min: 1, max: 10_000 }).withMessage("page must be 1 or more").toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be 1-100").toInt(),
  query("sort").optional().isIn(SORTS).withMessage(oneOf(SORTS)),
];

export const statsRules = [query("project").optional().isMongoId().withMessage("Invalid project id")];
