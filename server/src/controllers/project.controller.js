import * as projects from "../services/project.service.js";

export async function list(req, res) {
  res.json({ items: await projects.listProjects(req.user.id) });
}

export async function get(req, res) {
  res.json(await projects.getOwnedProject(req.user.id, req.params.id));
}

export async function create(req, res) {
  res.status(201).json(await projects.createProject(req.user.id, req.valid.body));
}

export async function update(req, res) {
  res.json(await projects.updateProject(req.user.id, req.params.id, req.valid.body));
}

export async function remove(req, res) {
  await projects.deleteProject(req.user.id, req.params.id);
  res.status(204).end();
}
