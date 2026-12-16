import "dotenv/config";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import os from "os";
import path from "path";
import express from "express";
import { fileURLToPath } from "url";
export { default } from "./vercel-handler.js";

const _dirname = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const frontendBP = path.join(_dirname, "Frontend", "dist");
app.use(express.static(frontendBP));
app.get(["/login", "/signup", "/about", "/dashboard", "/health-monitoring", "/predictors", "/predictors/:disease"], (_req, res) => {
  res.sendFile(path.join(frontendBP, "index.html"));
});

// Function to get the local IP address
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip over internal (i.e., 127.0.0.1) and non-IPv4 addresses
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "http://localhost/"; // Fallback to localhost if no external IPv4 address is found
}



const port = Number(process.env.PORT) || 8080;

if (!process.env.VERCEL) {
  connectDB()
    .catch((error) => {
      console.log("MongoDB connection failed:", error.name);
    })
    .finally(() => {
      app.on("error", (error) => {
        console.log("ERROR: ", error);
      });

      app.listen(port, "0.0.0.0", () => {
        console.log(`Server is running at port: ${port}`);
        const ip = getLocalIpAddress();
        console.log(`Local: http://localhost:${port}/`);
        console.log(`Network: http://${ip}:${port}/`);
      });
    });
}
