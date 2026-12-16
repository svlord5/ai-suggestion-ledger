import mongoose from "mongoose";

// Drop filter keys that aren't in the schema instead of passing them to MongoDB.
mongoose.set("strictQuery", true);

export async function connectDB(uri) {
  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
