import mongoose from "mongoose";

import { DECISIONS, KEPT_DECISIONS, TASK_TYPES, TOOLS, VERIFICATION_METHODS } from "../constants/enums.js";

const { ObjectId } = mongoose.Schema.Types;

const MAX_LINES = 100_000;

const lineCount = (label) => ({
  type: Number,
  required: [true, `${label} is required`],
  min: [0, `${label} cannot be negative`],
  max: [MAX_LINES, `${label} cannot exceed ${MAX_LINES}`],
  validate: { validator: Number.isInteger, message: `${label} must be a whole number` },
});

const suggestionSchema = new mongoose.Schema(
  {
    // Copied from the project, so ownership checks and stats filter on one field.
    owner: { type: ObjectId, ref: "User", required: true },
    project: { type: ObjectId, ref: "Project", required: [true, "Project is required"] },

    tool: { type: String, enum: { values: TOOLS, message: "Unknown tool" }, required: [true, "Tool is required"] },
    taskType: { type: String, enum: { values: TASK_TYPES, message: "Unknown task type" }, required: [true, "Task type is required"] },
    title: { type: String, required: [true, "Title is required"], trim: true, maxlength: 140 },
    prompt: { type: String, trim: true, maxlength: 10_000 },
    summary: { type: String, trim: true, maxlength: 5_000 },
    filePath: { type: String, trim: true, maxlength: 500 },

    decision: { type: String, enum: { values: DECISIONS, message: "Unknown decision" }, required: [true, "Decision is required"] },
    verification: {
      methods: {
        type: [{ type: String, enum: { values: VERIFICATION_METHODS, message: "Unknown verification method" } }],
        default: [],
      },
      notes: { type: String, trim: true, maxlength: 2_000 },
    },

    linesSuggested: lineCount("Lines suggested"),
    linesKept: lineCount("Lines kept"),

    causedBug: { type: Boolean, default: false },
    bugNotes: { type: String, trim: true, maxlength: 2_000 },
    bugFlaggedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
    // save() matches on __v and bumps it, so a second request saving a stale copy gets a VersionError
    // instead of writing fields that break the cross-field rules together (e.g. REJECTED + causedBug).
    optimisticConcurrency: true,
  },
);

/**
 * Rules that span several fields. They run on validate()/save() only, so every write must load the
 * document, assign fields and save(); findByIdAndUpdate/updateOne would bypass them.
 */
suggestionSchema.pre("validate", function () {
  const kept = KEPT_DECISIONS.includes(this.decision);
  const rejected = this.decision === "REJECTED";

  // 1. No duplicate methods.
  const methods = this.verification?.methods ?? [];
  const unique = [...new Set(methods)];
  if (unique.length !== methods.length) this.set("verification.methods", unique);

  // 2. Accepted or edited code must have been verified somehow.
  if (kept && unique.length === 0) {
    this.invalidate("verification.methods", "Accepted or edited suggestions need at least one verification method");
  }

  // 3. You can't keep more than was suggested.
  if (typeof this.linesKept === "number" && typeof this.linesSuggested === "number" && this.linesKept > this.linesSuggested) {
    this.invalidate("linesKept", "Lines kept cannot exceed lines suggested");
  }

  // 4. A rejected suggestion keeps nothing.
  if (rejected && typeof this.linesKept === "number" && this.linesKept !== 0) {
    this.invalidate("linesKept", "A rejected suggestion keeps 0 lines");
  }

  // 5. Only code that was kept can cause a bug. (The service returns 409 first; this is the backstop.)
  if (rejected && this.causedBug) {
    this.invalidate("causedBug", "Only accepted or edited suggestions can be flagged as causing a bug");
  }

  // 6. Keep the bug fields consistent. Flagging again keeps the first flag time; unflagging clears notes and date.
  if (this.causedBug && !this.bugFlaggedAt) {
    this.bugFlaggedAt = new Date();
  } else if (!this.causedBug) {
    this.bugNotes = undefined;
    this.bugFlaggedAt = null;
  }
});

suggestionSchema.index({ owner: 1, project: 1, createdAt: -1 });
suggestionSchema.index({ owner: 1, tool: 1, taskType: 1 });
suggestionSchema.index({ title: "text", summary: "text", prompt: "text", filePath: "text" });

export const Suggestion = mongoose.model("Suggestion", suggestionSchema);
export default Suggestion;
