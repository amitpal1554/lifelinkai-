import { app } from "./app.js";
import connectDB from "./db/index.js";

export default async function handler(req, res) {
  if (req.url?.startsWith("/api/")) {
    try {
      await connectDB();
    } catch (error) {
      console.error("Vercel database connection failed:", error.name);
      res.writeHead(503, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ message: "Database temporarily unavailable." }));
      return;
    }
  }

  return app(req, res);
}
