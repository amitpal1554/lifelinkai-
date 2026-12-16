import { BrowserRouter as Router, Navigate, Outlet, Routes, Route, useLocation } from "react-router-dom";
import React, { Suspense, lazy, useContext } from "react";
import Navbar from "./components/Navbar";
import PredictorsPage from "./pages/PredictorsPage";
import AboutPage from "./pages/AboutPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import DashboardPage from "./pages/DashboardPage";
import HomePage from "./pages/HomePage";
import BreastPage from "./pages/BreastPage";
import LungPage from "./pages/LungPage";
import HeartPage from "./pages/HeartPage";
import DiabetesPage from "./pages/DiabetesPage";
import { UserContext, UserContextProvider } from "./context/UserContext";

const HealthMonitoringPage = lazy(() => import("./pages/HealthMonitoringPage"));

function RequireUser() {
  const { userInfo } = useContext(UserContext);
  const location = useLocation();

  if (userInfo === undefined) return <p role="status">Checking sign-in…</p>;
  if (!userInfo) return <Navigate to="/login" state={{ from: location.pathname }} replace />;

  return (
    <>
      <Navbar />
      <Outlet />
    </>
  );
}

function App() {
  return (
    <UserContextProvider>
      <Router>
        <div className="App">
          <Routes>
            {/* Routes without Navbar */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />

            {/* Routes with Navbar */}
            <Route
              path="/"
              element={
                <div>
                  <Navbar />
                  <HomePage />
                </div>
              }
            />
            <Route
              path="/predictors"
              element={
                <div>
                  <Navbar />
                  <PredictorsPage />
                </div>
              }
            />
            <Route element={<RequireUser />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route
                path="/health-monitoring"
                element={
                  <Suspense fallback={<p role="status">Loading Health Monitoring…</p>}>
                    <HealthMonitoringPage />
                  </Suspense>
                }
              />
              <Route path="/predictors/breast" element={<BreastPage />} />
              <Route path="/predictors/lung" element={<LungPage />} />
              <Route path="/predictors/heart" element={<HeartPage />} />
              <Route path="/predictors/diabetes" element={<DiabetesPage />} />
            </Route>
            <Route
              path="/about"
              element={
                <div>
                  <Navbar />
                  <AboutPage />
                </div>
              }
            />
          </Routes>
        </div>
      </Router>
    </UserContextProvider>
  );
}

export default App;
