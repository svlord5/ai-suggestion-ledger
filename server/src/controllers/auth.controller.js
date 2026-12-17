import * as auth from "../services/auth.service.js";

export async function register(req, res) {
  res.status(201).json(await auth.registerUser(req.valid.body));
}

export async function login(req, res) {
  res.json(await auth.loginUser(req.valid.body));
}

export async function me(req, res) {
  res.json({ user: await auth.getCurrentUser(req.user.id) });
}
