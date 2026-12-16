import React, { useState } from "react";
import "../App.css";
import { FiUpload, FiFileText } from "react-icons/fi";
import Loader from "react-loader-spinner";
import "react-loader-spinner/dist/loader/css/react-spinner-loader.css";
import { downloadPredictionReport } from "../utils/predictionReport.js";

const DiabetesPage = () => {
  const [formData, setFormData] = useState({
    pregnancies: "",
    glucose: "",
    bloodPressure: "",
    skinThickness: "",
    insulin: "",
    bmi: "",
    diabetesPedigreeFunction: "",
    age: "",
  });
  const [predictionResult, setPredictionResult] = useState("");
  const [error, setError] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [loading, setLoading] = useState(false); // State for loading spinner
  const [showModal, setShowModal] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleUploadReport = async (e) => {
    const file = e.target.files[0];
    setError("");
    if (
      !file ||
      (file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf"))
    ) {
      setError("Please upload a valid PDF file.");
      return;
    }

    setLoading(true);
    const uploadData = new FormData();
    uploadData.append("pdfFile", file);

    try {
      const response = await fetch("/api/pdf/diabetes-scraper", {
        method: "POST",
        body: uploadData,
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || "PDF upload request failed.");
      }

      const valueOrEmpty = (value) =>
        value === null || value === undefined ? "" : String(value);
      setFormData({
        pregnancies: valueOrEmpty(data.Pregnancies),
        glucose: valueOrEmpty(data.Glucose),
        bloodPressure: valueOrEmpty(data.BloodPressure),
        skinThickness: valueOrEmpty(data.SkinThickness),
        insulin: valueOrEmpty(data.Insulin),
        bmi: valueOrEmpty(data.BMI),
        diabetesPedigreeFunction: valueOrEmpty(
          data.DiabetesPedigreeFunction
        ),
        age: valueOrEmpty(data.Age),
      });
    } catch (error) {
      console.error("PDF upload failed:", error.message);
      setError(error.message || "Failed to process PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); // Start loading spinner

    try {
      const response = await fetch(
        "/api/v1/predict/diabetes-pred",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
          credentials: "include",
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || "Prediction request failed.");
      }
      setPredictionResult(data.result);
      setError("");
      setShowResult(true);
    } catch (error) {
      console.error("Prediction failed:", error.message);
      setError(error.message || "Failed to predict. Please try again.");
      setPredictionResult("");
      setShowResult(false);
    } finally {
      setLoading(false); // Stop loading spinner
    }
  };

  const handleRePredict = () => {
    setShowResult(false);
    setPredictionResult("");
    setFormData({
      pregnancies: "",
      glucose: "",
      bloodPressure: "",
      skinThickness: "",
      insulin: "",
      bmi: "",
      diabetesPedigreeFunction: "",
      age: "",
    });
  };

  const generateDynamicPDF = async () => {
    try {
      setLoading(true);
      await downloadPredictionReport({
        filename: "Diabetes_Pred_Result.pdf",
        disease: "Diabetes",
        fields: [
          { label: "Pregnancies", value: formData.pregnancies },
          { label: "Glucose", value: formData.glucose },
          { label: "Blood Pressure", value: formData.bloodPressure },
          { label: "Skin Thickness", value: formData.skinThickness },
          { label: "Insulin", value: formData.insulin },
          { label: "BMI", value: formData.bmi },
          {
            label: "Diabetes Pedigree Function",
            value: formData.diabetesPedigreeFunction,
          },
          { label: "Age", value: formData.age },
        ],
        result: predictionResult,
      });

      setError("");
    } catch (error) {
      console.error("Failed to generate PDF:", error.message);
      setError("Failed to generate PDF. Please try again.");
    } finally {
      setLoading(false); // Stop loading spinner
    }
  };

  return (
    <div className="diabetes-page-container">
      <h1 className="diabetes-page-header">DIABETES PREDICTOR</h1>
      <div
        className="loader-overlay"
        style={{ display: loading ? "flex" : "none" }}
      >
        <Loader type="TailSpin" color="#FFF" height={70} width={70} />
      </div>
      {!showResult ? (
        <form className="diabetes-page-form" onSubmit={handleSubmit}>
          <div className="diabetes-page-input-container">
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="pregnancies"
              placeholder="Number of Pregnancies"
              value={formData.pregnancies || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="glucose"
              placeholder="Glucose Level"
              value={formData.glucose || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="bloodPressure"
              placeholder="Blood Pressure"
              value={formData.bloodPressure || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="skinThickness"
              placeholder="Skin Thickness"
              value={formData.skinThickness || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="insulin"
              placeholder="Insulin"
              value={formData.insulin || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="bmi"
              placeholder="BMI (Body Index Mass)"
              value={formData.bmi || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="diabetesPedigreeFunction"
              placeholder="Diabetes Pedigree Function"
              value={formData.diabetesPedigreeFunction || ""}
              onChange={handleChange}
            />
            <input
              className="diabetes-page-input"
              type="number"
              step="any"
              required
              name="age"
              placeholder="Age"
              value={formData.age || ""}
              onChange={handleChange}
            />
          </div>
          <div className="diabetes-page-upload-report-container">
            <p>
              Don't want to type manually? Upload your report and we will do it
              for you
            </p>

            <div
              style={{
                display: "flex",
                gap: "1rem",
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              <label
                htmlFor="upload-report"
                className="diabetes-page-upload-label"
              >
                <FiUpload className="diabetes-page-upload-icon" /> Upload Report
                <input
                  id="upload-report"
                  type="file"
                  accept="application/pdf"
                  onChange={handleUploadReport}
                  className="diabetes-page-upload-input"
                />
              </label>

              <button
                type="button"
                className="diabetes-page-upload-label diabetes-page-dummy-report"
                onClick={() => setShowModal(true)}
              >
                <FiFileText className="diabetes-page-upload-icon" /> Test
                Reports
              </button>
            </div>

            <button type="submit" className="diabetes-page-button">
              Predict
            </button>

            {showModal && (
              <div className="diabetes-page-modal-overlay">
                <div className="diabetes-page-modal-content">
                  <h3>Select a Report to download</h3>
                  <a
                    href="/ReportTemplate/Diabetes/DiabetesDummy.pdf"
                    download
                    className="diabetes-page-button"
                  >
                    Dummy Report
                  </a>
                  <a
                    href="/ReportTemplate/Diabetes/Diabetes_Suffering.pdf"
                    download
                    className="diabetes-page-button"
                  >
                    Suffering Report
                  </a>
                  <a
                    href="/ReportTemplate/Diabetes/Diabetes_NotSuffering.pdf"
                    download
                    className="diabetes-page-button"
                  >
                    Not Suffering Report
                  </a>
                  <button
                    type="button"
                    className="diabetes-page-button"
                    style={{ backgroundColor: "red" }}
                    onClick={() => setShowModal(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      ) : (
        <div className="diabetes-page-result-container">
          <p style={{ fontWeight: "bolder", fontSize: "1.5rem" }}>
            Prediction Result:
          </p>
          <p>Number of Pregnancies: {formData.pregnancies}</p>
          <p>Glucose Level: {formData.glucose}</p>
          <p>Blood Pressure: {formData.bloodPressure}</p>
          <p>Skin Thickness: {formData.skinThickness}</p>
          <p>Insulin: {formData.insulin}</p>
          <p>BMI (Body Index Mass): {formData.bmi}</p>
          <p>Diabetes Pedigree Function: {formData.diabetesPedigreeFunction}</p>
          <p>Age: {formData.age}</p>
          <p
            className={`prediction-text ${
              predictionResult.includes("not") ? "no-diabetes" : "diabetes"
            }`}
          >
            {predictionResult}
          </p>
          <button className="diabetes-page-button" onClick={generateDynamicPDF}>
            Download Report
          </button>
          <button className="diabetes-page-button" onClick={handleRePredict}>
            Re-predict
          </button>
        </div>
      )}
      {error && <p className="error-message">{error}</p>}
    </div>
  );
};

export default DiabetesPage;
