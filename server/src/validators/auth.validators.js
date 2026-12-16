import { body } from "express-validator";

const email = () =>
  body("email")
    .isString().withMessage("Email is required")
    .trim()
    .toLowerCase()
    .isEmail().withMessage("Email is not valid")
    .isLength({ max: 254 }).withMessage("Email is too long");

export const registerRules = [
  body("name").isString().withMessage("Name is required").trim().isLength({ min: 1, max: 80 }).withMessage("Name must be 1-80 characters"),
  email(),
  body("password")
    .isString().withMessage("Password is required")
    .isLength({ min: 8 }).withMessage("Password must be at least 8 characters")
    // bcrypt ignores everything after 72 bytes, so longer passwords would be silently truncated.
    .custom((value) => Buffer.byteLength(value, "utf8") <= 72).withMessage("Password must be at most 72 bytes"),
];

export const loginRules = [
  email(),
  body("password").isString().withMessage("Password is required").notEmpty().withMessage("Password is required"),
];
