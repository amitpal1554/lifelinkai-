import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const connectDB = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing. Add it to Backend/.env");
    }

    const connectionInstance = await mongoose.connect(
      `${process.env.MONGODB_URI.replace(/\/$/, "")}/${DB_NAME}`,
      { serverSelectionTimeoutMS: 10000 }
    );
    console.log(
      `\n MongoDB connected !! DB HOST: ${connectionInstance.connection.host}`
    );
  } catch (error) {
    console.log("MONGODB connection failed", error);
    throw error;
  }
};

export default connectDB;
