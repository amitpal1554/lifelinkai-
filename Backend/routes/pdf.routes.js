import { uploadDestination } from "../utils/uploads.js";
import express from "express";
import multer from "multer";
import path from "path";
import { heartScraper, diabetesScraper } from "../controllers/pdf.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();
const storage = multer.diskStorage({
  destination: uploadDestination,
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
