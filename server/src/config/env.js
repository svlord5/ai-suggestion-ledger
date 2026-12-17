import dotenv from "dotenv";

dotenv.config({ quiet: true });

const REQUIRED = ["MONGODB_URI", "JWT_SECRET"];

const missing = REQUIRED.filter((key) => !process.env[key]?.trim());
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}. Copy .env.example to .env and fill them in.`);
}

const NODE_ENV = process.env.NODE_ENV || "development";

export const env = Object.freeze({
  NODE_ENV,
  isProd: NODE_ENV === "production",
  // Not 5000: macOS AirPlay Receiver listens there and answers 403.
  PORT: Number(process.env.PORT) || 5050,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  // Lower in tests to keep them fast; 12 is a sensible production cost.
  BCRYPT_ROUNDS: Number(process.env.BCRYPT_ROUNDS) || 12,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || "http://localhost:5173",
});
