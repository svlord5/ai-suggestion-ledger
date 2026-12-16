import cors from "cors";
import express from "express";

import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { authRoutes, projectRoutes, statsRoutes, suggestionRoutes } from "./routes/index.js";

const app = express();

app.disable("x-powered-by");
// The JWT travels in the Authorization header, not a cookie, so no `credentials` needed.
app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/suggestions", suggestionRoutes);
app.use("/api/stats", statsRoutes);

app.use(notFound);
app.use(errorHandler);

// No listen() here: server.js starts it, and tests import the app directly.
export default app;
