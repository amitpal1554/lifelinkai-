import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

let connecting;

export default async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing.");

  if (!connecting) {
    connecting = mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB_NAME || DB_NAME,
      serverSelectionTimeoutMS: 10000,
    }).finally(() => {
      connecting = undefined;
    });
  }

  return connecting;
}
