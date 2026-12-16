import React from "react";
import { FiActivity, FiArrowRight, FiClipboard } from "react-icons/fi";
import { Link } from "react-router-dom";
import "../Health.css";

export default function DashboardPage() {
  return (
    <main className="health-shell">
      <div className="health-hero">
        <h1 className="ll-display">Your dashboard</h1>
        <p>Choose a disease predictor or keep track of your daily health.</p>
      </div>
      <div className="health-dashboard-grid">
        <Link className="health-panel health-module" to="/predictors">
          <FiClipboard className="health-module-icon" aria-hidden="true" />
          <h2>Disease Prediction</h2>
          <p>Open the heart, diabetes, breast cancer, and lung cancer predictors.</p>
          <span>Open predictors <FiArrowRight aria-hidden="true" /></span>
        </Link>
        <Link className="health-panel health-module" to="/health-monitoring">
          <FiActivity className="health-module-icon health-module-icon-mint" aria-hidden="true" />
          <h2>Health Monitoring</h2>
          <p>Log daily habits and vitals, see trends, and track your routine goals.</p>
          <span>Open health monitoring <FiArrowRight aria-hidden="true" /></span>
        </Link>
      </div>
    </main>
  );
}
