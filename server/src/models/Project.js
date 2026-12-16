import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: [true, "Name is required"], trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 1000 },
    repoUrl: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

// One name per user, case-insensitive ("API" and "api" clash). A clash is error 11000, which the error middleware turns into 409.
projectSchema.index({ owner: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Project = mongoose.model("Project", projectSchema);
export default Project;
