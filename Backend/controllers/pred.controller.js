import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

import path from "path";
import fs from "fs";

// Set up multer for file uploads

// Get the directory path of the current ES module file
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pythonExecutable =
  process.env.PYTHON_EXECUTABLE ||
  (process.platform === "win32" ? "python" : "python3");

//------------------------------------

import multer from "multer";

const uploadsDirectory = resolve(__dirname, "../uploads");
fs.mkdirSync(uploadsDirectory, { recursive: true });

const lungModelPath = resolve(
  __dirname,
  "../ML/Lung Cancer Prediction/LCD.h5"
);

const isGitLfsPointer = (filePath) => {
  const fileDescriptor = fs.openSync(filePath, "r");
  try {
    const header = Buffer.alloc(64);
    const bytesRead = fs.readSync(fileDescriptor, header, 0, header.length, 0);
    return header
      .toString("utf8", 0, bytesRead)
      .startsWith("version https://git-lfs.github.com/spec/v1");
  } finally {
    fs.closeSync(fileDescriptor);
  }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDirectory),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
});

export { upload };

// Define the relative path to the heartpredict.py script
const heartPath = resolve(
  __dirname,
  "../ML/Heart Disease Prediction/heartpredict.py"
);

// Define the relative path to the diabetespredict.py script
const diabetesPath = resolve(
  __dirname,
  "../ML/Diabetes Prediction/diabetespredict.py"
);

const heartpred = asyncHandler(async (req, res) => {
  try {
    const { p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13 } = req.body;

    const toBinaryValue = (value, trueLabel, falseLabel, fieldName) => {
      const normalizedValue = String(value ?? "").trim().toLowerCase();
      if (normalizedValue === trueLabel) return 1;
      if (normalizedValue === falseLabel) return 0;
      if (normalizedValue === "0" || normalizedValue === "1") {
        return Number(normalizedValue);
      }
      throw new ApiError(400, `${fieldName} must be 0 or 1`);
    };

    const inputData = [
      p1,
      toBinaryValue(p2, "male", "female", "Sex"),
      p3,
      p4,
      p5,
      toBinaryValue(p6, "yes", "no", "Fasting blood sugar"),
      p7,
      p8,
      p9,
      p10,
      p11,
      p12,
      p13,
    ];

    if (
      inputData.some(
        (value) =>
          value === undefined ||
          value === null ||
          String(value).trim() === "" ||
          !Number.isFinite(Number(value))
      )
    ) {
      throw new ApiError(400, "All heart prediction fields must be numeric");
    }

    const python = spawn(pythonExecutable, [
      heartPath,
      ...inputData.map(String),
    ]);

    let predictionVal = "";

    python.stdout.on("data", (data) => {
      predictionVal += data.toString();
    });

    python.stderr.on("data", (data) => {
      console.error("python stderr: ", data.toString());
    });

    python.on("error", (error) => {
      console.error("Could not start Python for heart prediction:", error);
      if (!res.headersSent) {
        res.status(500).json({
          message: "Python is unavailable. Install Python and the ML dependencies.",
        });
      }
    });

    python.on("close", (code) => {
      if (res.headersSent) return;
      if (code !== 0) {
        console.error(`Python script exited with code ${code}`);
        res.status(500).json({ message: "Python script error" });
      } else {
        const result = predictionVal.trim().split(/\s+/).pop();
        if (result === "1") {
          res.json({
            prediction: result,
            result: "The person is suffering from Heart Disease",
          });
        } else if (result === "0") {
          res.json({
            prediction: result,
            result: "The person is not suffering from Heart Disease",
          });
        } else {
          res.status(500).json({ message: "Heart prediction returned no result" });
        }
      }
    });
  } catch (error) {
    console.error("Error", error);
    const statusCode = error instanceof ApiError ? error.statusCode : 500;
    res.status(statusCode).json({
      message: error instanceof ApiError ? error.message : "Failed to predict",
    });
  }
});

const diabetespred = asyncHandler(async (req, res) => {
  try {
    const {
      pregnancies,
      glucose,
      bloodPressure,
      skinThickness,
      insulin,
      bmi,
      diabetesPedigreeFunction,
      age,
    } = req.body;

    const inputData = [
      pregnancies,
      glucose,
      bloodPressure,
      skinThickness,
      insulin,
      bmi,
      diabetesPedigreeFunction,
      age,
    ];

    if (!inputData.every((value) => typeof value !== "undefined")) {
      throw new ApiError(400, "All inputData fields must be provided");
    }

    if (
      inputData.some(
        (value) =>
          value === undefined ||
          value === null ||
          String(value).trim() === "" ||
          !Number.isFinite(Number(value))
      )
    ) {
      throw new ApiError(400, "All diabetes prediction fields must be numeric");
    }

    const pythonProcess = spawn(pythonExecutable, [
      diabetesPath,
      ...inputData.map(String),
    ]);

    let predictionVal = "";

    pythonProcess.stdout.on("data", (data) => {
      predictionVal += data.toString();
    });

    pythonProcess.stderr.on("data", (data) => {
      console.error(`stderr: ${data.toString()}`);
    });

    pythonProcess.on("error", (error) => {
      console.error("Could not start Python for diabetes prediction:", error);
      if (!res.headersSent) {
        res.status(500).json({
          message: "Python is unavailable. Install Python and the ML dependencies.",
        });
      }
    });

    pythonProcess.on("close", (code) => {
      if (res.headersSent) return;
      if (code !== 0) {
        console.error(`Python script exited with code ${code}`);
        res.status(500).json({ message: "Python script error" });
      } else {
        const result = predictionVal.trim().split(/\s+/).pop();
        if (result === "1") {
          res.json({
            prediction: result,
            result: "The person is suffering from Diabetes",
          });
        } else if (result === "0") {
          res.json({
            prediction: result,
            result: "The person is not suffering from Diabetes",
          });
        } else {
          res.status(500).json({ message: "Diabetes prediction returned no result" });
        }
      }
    });
  } catch (error) {
    console.error("Error", error);
    const statusCode = error instanceof ApiError ? error.statusCode : 500;
    res.status(statusCode).json({
      message: error instanceof ApiError ? error.message : "Failed to predict",
    });
  }
});

const lungpred = asyncHandler(async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No image file uploaded" });
    }

    const filePath = req.file.path;
    if (!fs.existsSync(lungModelPath) || isGitLfsPointer(lungModelPath)) {
      fs.unlink(filePath, (error) => {
        if (error) console.error("Could not remove uploaded image:", error);
      });
      return res.status(503).json({
        message:
          "The lung model is not downloaded. Clone the project with Git LFS and run `git lfs pull` before predicting.",
      });
    }

    if (!fs.existsSync(filePath)) {
      throw new ApiError(404, "Uploaded file not found");
    }

    const pythonProcess = spawn(pythonExecutable, [
      path.resolve(__dirname, "../ML/Lung Cancer Prediction/predict.py"),
      filePath,
    ]);

    let predictionData = "";
    let stderrData = "";

    pythonProcess.stdout.on("data", (data) => {
      predictionData += data.toString();
    });

    pythonProcess.stderr.on("data", (data) => {
      // TensorFlow logs warnings on stderr even on success
      stderrData += data.toString();
      console.error(`Lung predict stderr: ${data}`);
    });

    pythonProcess.on("error", (error) => {
      console.error("Could not start Python for lung prediction:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Python runtime unavailable" });
      }
    });

    pythonProcess.on("close", (code) => {
      if (res.headersSent) return;
      const result =
        predictionData
          .trim()
          .split("\n")
          .filter(Boolean)
          .pop() || "";

      if (code === 0 && (result === "cancerous" || result === "non-cancerous")) {
        if (result === "cancerous") {
          res
            .status(200)
            .json({ prediction: "Person is suffering from Lung Cancer" });
        } else {
          res
            .status(200)
            .json({ prediction: "Person is not suffering from Lung Cancer" });
        }
      } else {
        console.error("Lung prediction failed", { code, result, stderrData });
        if (!res.headersSent) {
          const missingModule = `${predictionData}\n${stderrData}`.match(
            /No module named ['"]([^'"]+)['"]/
          );
          res.status(500).json({
            message: missingModule
              ? `Python dependency '${missingModule[1]}' is missing. Install Backend/requirements.txt.`
              : "Lung prediction failed. Check the Backend terminal output for details.",
          });
        }
      }

      fs.unlink(filePath, (err) => {
        if (err) {
          console.error("Error deleting file:", err);
        }
      });
    });
  } catch (error) {
    console.error("Error in lungpred controller:", error);
    const statusCode = error instanceof ApiError ? error.statusCode : 500;
    res.status(statusCode).json({
      message: error instanceof ApiError ? error.message : "Internal server error",
    });
  }
});

const breastpred = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No image file uploaded" });
  }

  const filePath = req.file.path;
  console.log("Resolved file path:", filePath);

  if (!fs.existsSync(filePath)) {
    throw new ApiError(404, "Uploaded file not found");
  }

  const pythonProcess = spawn(pythonExecutable, [
    path.resolve(
      __dirname,
      "../ML/Breast Cancer Prediction/breast_cancer_prediction.py"
    ),
    filePath,
  ]);

  let predictionData = "";
  let stderrData = "";

  pythonProcess.stdout.on("data", (data) => {
    predictionData += data.toString();
  });

  pythonProcess.stderr.on("data", (data) => {
    stderrData += data.toString();
    console.error(`Breast predict stderr: ${data}`);
  });

  pythonProcess.on("error", (error) => {
    console.error("Could not start Python for breast prediction:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: "Python runtime unavailable" });
    }
  });

  pythonProcess.on("close", (code) => {
    if (res.headersSent) return;
    const result =
      predictionData
        .trim()
        .split("\n")
        .filter(Boolean)
        .pop() || "";

    if (code === 0 && result) {
      res.status(200).json({ prediction: result });
    } else {
      console.error("Breast prediction failed", { code, result, stderrData });
      if (!res.headersSent) {
        res.status(500).json({ error: "Prediction error" });
      }
    }

    fs.unlink(filePath, (err) => {
      if (err) {
        console.error("Error deleting file:", err);
      }
    });
  });
});

export { heartpred, diabetespred, lungpred, breastpred };
