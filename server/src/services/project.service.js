import mongoose from "mongoose";

import { Project } from "../models/Project.js";
import { Suggestion } from "../models/Suggestion.js";
import { ApiError } from "../utils/ApiError.js";

const EDITABLE = ["name", "description", "repoUrl"];

/** Your projects, newest first, each with how many suggestions it holds. */
export async function listProjects(ownerId) {
  const owner = new mongoose.Types.ObjectId(ownerId);
  const [projects, counts] = await Promise.all([
    Project.find({ owner }).sort({ createdAt: -1 }).lean(),
    Suggestion.aggregate([{ $match: { owner } }, { $group: { _id: "$project", count: { $sum: 1 } } }]),
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));
  return projects.map(({ __v, ...p }) => ({ ...p, suggestionCount: countById.get(String(p._id)) ?? 0 }));
}

/** Loads a project only if it belongs to the caller. Someone else's project is a 404, not a 403. */
export async function getOwnedProject(ownerId, projectId) {
  const project = await Project.findOne({ _id: projectId, owner: ownerId });
  if (!project) throw ApiError.notFound("Project not found");
  return project;
}

export async function createProject(ownerId, data) {
  return Project.create({ ...pick(data), owner: ownerId });
}

export async function updateProject(ownerId, projectId, data) {
  const project = await getOwnedProject(ownerId, projectId);
  project.set(pick(data));
  return project.save();
}

/** Deletes the project and its suggestions, so stats never count orphans. */
export async function deleteProject(ownerId, projectId) {
  const project = await getOwnedProject(ownerId, projectId);
  await Suggestion.deleteMany({ owner: ownerId, project: project._id });
  await project.deleteOne();
}

function pick(data) {
  return Object.fromEntries(EDITABLE.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
}
