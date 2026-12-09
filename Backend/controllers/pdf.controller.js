import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const controllerDirectory = path.dirname(fileURLToPath(import.meta.url));
const pythonExecutable =
  process.env.PYTHON_EXECUTABLE ||
  (process.platform === "win32" ? "python" : "python3");

const runPdfScraper = (req, res, scriptName) => {
  if (!req.file) {
    return res.status(400).json({ message: "No PDF file uploaded." });
  }

  const pdfPath = req.file.path;
  const scriptPath = path.resolve(
    controllerDirectory,
    "../DataScrapingScripts",
    scriptName
  );
  const pythonProcess = spawn(pythonExecutable, [scriptPath, pdfPath]);
  let stdout = "";
  let stderr = "";
  let fileRemoved = false;

  const removeUploadedFile = () => {
    if (fileRemoved) return;
    fileRemoved = true;
    fs.unlink(pdfPath, (error) => {
      if (error && error.code !== "ENOENT") {
        console.error("Could not remove uploaded PDF:", error);
      }
    });
  };

  pythonProcess.stdout.on("data", (data) => {
    stdout += data.toString();
  });

  pythonProcess.stderr.on("data", (data) => {
    stderr += data.toString();
  });

  pythonProcess.on("error", (error) => {
    console.error("Could not start Python PDF scraper:", error);
    removeUploadedFile();
    if (!res.headersSent) {
      res.status(500).json({
        message: "Python is unavailable. Install Python and the PDF dependencies.",
      });
    }
  });

  pythonProcess.on("close", (code) => {
    removeUploadedFile();
    if (res.headersSent) return;

    if (code !== 0) {
      console.error("PDF scraping failed:", { code, stderr });
      return res.status(422).json({
        message: "Could not read the PDF. Please use a supported text-based report.",
      });
    }

    try {
      res.json(JSON.parse(stdout.trim()));
    } catch (error) {
      console.error("PDF scraper returned invalid JSON:", error);
      res.status(500).json({ message: "Could not process the uploaded PDF." });
    }
  });
};

export const heartScraper = (req, res) =>
  runPdfScraper(req, res, "scrapHeart.py");

export const diabetesScraper = (req, res) =>
  runPdfScraper(req, res, "scrapDiabetes.py");
