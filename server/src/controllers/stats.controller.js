import { getStats } from "../services/stats.service.js";

export async function stats(req, res) {
  res.json(await getStats(req.user.id, req.valid.query));
}
