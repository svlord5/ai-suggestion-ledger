import { body } from "express-validator";

const name = () => body("name").isString().withMessage("Name is required").trim().isLength({ min: 1, max: 100 }).withMessage("Name must be 1-100 characters");
const description = () => body("description").optional({ values: "null" }).isString().trim().isLength({ max: 1000 }).withMessage("Description is too long");
const repoUrl = () =>
  body("repoUrl")
    .optional({ values: "falsy" })
    .isString()
    .trim()
    .isURL({ protocols: ["http", "https"], require_protocol: true }).withMessage("Repo URL must be a full http(s) URL")
    .isLength({ max: 500 });

export const createProjectRules = [name(), description(), repoUrl()];

export const updateProjectRules = [name().optional(), description(), repoUrl()];
