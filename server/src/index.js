// Entry point on Vercel. Locally, `npm run dev` uses server.js instead, which connects and calls listen().
//
// On Vercel there is no long-running process to connect once at start-up, so the first request
// opens the MongoDB connection and later requests on the same warm instance reuse it.
import express from "express";
import mongoose from "mongoose";

import app from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";

let connecting = null;

function ensureConnected() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  connecting ??= connectDB(env.MONGODB_URI).catch((err) => {
    connecting = null; // let the next request retry instead of caching the failure
    throw err;
  });
  return connecting;
}

const server = express();

server.use(async (_req, res, next) => {
  try {
    await ensureConnected();
    next();
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    // Same error shape as the rest of the API, so the client shows a readable message.
    res.status(503).json({ error: { code: "DB_UNAVAILABLE", message: "The database is unavailable. Please try again shortly." } });
  }
});
server.use(app);

export default server;
