import { Router } from "express";

import * as auth from "../controllers/auth.controller.js";
import * as projects from "../controllers/project.controller.js";
import { stats } from "../controllers/stats.controller.js";
import * as suggestions from "../controllers/suggestion.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import { loginRules, registerRules } from "../validators/auth.validators.js";
import { createProjectRules, updateProjectRules } from "../validators/project.validators.js";
import {
  bugRules,
  createSuggestionRules,
  listSuggestionRules,
  statsRules,
  updateSuggestionRules,
} from "../validators/suggestion.validators.js";

const id = validateObjectId("id");

// Express 5 forwards rejected promises from async handlers to the error middleware, so no try/catch or asyncHandler.

export const authRoutes = Router()
  .post("/register", validate(registerRules), auth.register)
  .post("/login", validate(loginRules), auth.login)
  .get("/me", requireAuth, auth.me);

export const projectRoutes = Router()
  .use(requireAuth)
  .get("/", projects.list)
  .post("/", validate(createProjectRules), projects.create)
  .get("/:id", id, projects.get)
  .patch("/:id", id, validate(updateProjectRules), projects.update)
  .delete("/:id", id, projects.remove);

export const suggestionRoutes = Router()
  .use(requireAuth)
  .get("/", validate(listSuggestionRules), suggestions.list)
  .post("/", validate(createSuggestionRules), suggestions.create)
  .get("/:id", id, suggestions.get)
  .patch("/:id", id, validate(updateSuggestionRules), suggestions.update)
  .patch("/:id/bug", id, validate(bugRules), suggestions.setBug)
  .delete("/:id", id, suggestions.remove);

export const statsRoutes = Router().use(requireAuth).get("/", validate(statsRules), stats);
