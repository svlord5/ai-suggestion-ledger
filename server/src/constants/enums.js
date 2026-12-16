// Single source for every enum: models import these now, validators will later.

export const TOOLS = Object.freeze(["CODE0", "CLAUDE_CODE", "ANTIGRAVITY", "COPILOT", "CURSOR", "CHATGPT", "OTHER"]);

export const TASK_TYPES = Object.freeze(["FEATURE", "BUG_FIX", "REFACTOR", "TESTS", "DOCS", "CONFIG", "OTHER"]);

export const DECISIONS = Object.freeze(["ACCEPTED", "EDITED", "REJECTED"]);

/** Decisions whose code ends up in the codebase: they need verification and can be flagged as bugs. */
export const KEPT_DECISIONS = Object.freeze(["ACCEPTED", "EDITED"]);

export const VERIFICATION_METHODS = Object.freeze(["TESTS", "MANUAL_TESTING", "CODE_REVIEW", "DOCS"]);
