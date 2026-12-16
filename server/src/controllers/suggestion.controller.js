import * as suggestions from "../services/suggestion.service.js";

export async function list(req, res) {
  res.json(await suggestions.listSuggestions(req.user.id, req.valid.query));
}

export async function get(req, res) {
  res.json(await suggestions.getSuggestion(req.user.id, req.params.id));
}

export async function create(req, res) {
  res.status(201).json(await suggestions.createSuggestion(req.user.id, req.valid.body));
}

export async function update(req, res) {
  res.json(await suggestions.updateSuggestion(req.user.id, req.params.id, req.valid.body));
}

export async function setBug(req, res) {
  res.json(await suggestions.setBugFlag(req.user.id, req.params.id, req.valid.body));
}

export async function remove(req, res) {
  await suggestions.deleteSuggestion(req.user.id, req.params.id);
  res.status(204).end();
}
