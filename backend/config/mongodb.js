import mongoose from "mongoose";
import "dotenv/config";

mongoose.set("bufferCommands", false);

let connectPromise = null;

export const isDbConnected = () => mongoose.connection.readyState === 1;

const connectDB = async () => {
  if (isDbConnected()) return;
  if (mongoose.connection.readyState === 2 && connectPromise) return connectPromise;

  const uri = process.env.DB_CONNECTION || process.env.MONGODB_URI;
  if (!uri) {
    console.warn("[DB] No DB_CONNECTION/MONGODB_URI configured — using in-memory store");
    return;
  }

  connectPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      socketTimeoutMS: 25000,
      maxPoolSize: 5,
    })
    .then(() => {
      console.log("[DB] MongoDB connected");
    })
    .catch((err) => {
      connectPromise = null;
      console.warn("[DB] MongoDB unavailable — using in-memory store:", err.message);
    });

  return connectPromise;
};

export default connectDB;