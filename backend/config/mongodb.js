import mongoose from "mongoose";
import "dotenv/config";

mongoose.set("bufferCommands", false);

export const isDbConnected = () => mongoose.connection.readyState === 1;

const connectDB = async () => {
  const uri = process.env.DB_CONNECTION || process.env.MONGODB_URI;
  if (!uri) {
    console.warn("[DB] No DB_CONNECTION/MONGODB_URI configured — using in-memory store");
    return;
  }
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 4000,
      connectTimeoutMS: 4000,
    });
    console.log("[DB] MongoDB connected");
  } catch (err) {
    console.warn("[DB] MongoDB unavailable — using in-memory store:", err.message);
  }
};

export default connectDB;