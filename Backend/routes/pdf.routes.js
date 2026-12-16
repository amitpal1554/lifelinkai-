import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { heartScraper, diabetesScraper } from "../controllers/pdf.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();
const uploadsDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../uploads"
);
fs.mkdirSync(uploadsDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadsDirectory,
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (path.extname(file.originalname).toLowerCase() === ".pdf") {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
});

router.post("/heart-scraper", verifyJWT, upload.single("pdfFile"), heartScraper);
router.post("/diabetes-scraper", verifyJWT, upload.single("pdfFile"), diabetesScraper);

export default router;
