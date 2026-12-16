import React, { useState, useContext } from "react";
import "../App.css";
import LoginVector from "../assets/LoginVector.png";
import { UserContext } from "../context/UserContext";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

function LoginPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [guestLoading, setGuestLoading] = useState(false);

  const { setUserInfo } = useContext(UserContext);
  const navigate = useNavigate();
  const { state } = useLocation();
  const destination = state?.from || "/dashboard";
  async function login(e) {
    e.preventDefault();

    // Client-side validation
    if (!email || !password) {
      toast.error("Please fill out all fields");
      return;
    }

    // Email format validation including the presence of "@"
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast.error("Please enter a valid email address");
      return;
    }

    try {
      const response = await fetch("/api/v1/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
        credentials: "include",
      });

      if (!response.ok) {
        if (response.status === 401) {
          toast.error("Email or password does not match");
        } else if (response.status === 404) {
          toast.error("User does not exist. Please sign up first.");
        } else {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return;
      }

      const userInfo = await response.json();
      // Navbar expects profile shape: { data: { username, ... } }
      setUserInfo({ data: userInfo?.data?.user || userInfo?.data });
      toast.success("Login successful!");

      // Delay navigation to show the toast for a few seconds
      setTimeout(() => {
        navigate(destination, { replace: true });
      }, 3000); // 3 seconds delay
    } catch (error) {
      console.error("Error:", error);
      toast.error("An unexpected error occurred. Please try again.");
    }
  }

  async function loginAsGuest() {
    setGuestLoading(true);
    try {
      const response = await fetch("/api/v1/users/guest-login", {
        method: "POST",
        credentials: "include",
      });
      const responseData = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          responseData?.message || "Guest login failed. Please try again."
        );
      }

      setUserInfo({ data: responseData?.data?.user || responseData?.data });
      navigate(destination, { replace: true });
    } catch (error) {
      console.error("Guest login failed:", error);
      toast.error(error.message || "Guest login failed. Please try again.");
    } finally {
      setGuestLoading(false);
    }
  }

  return (
    <div className="login-page">
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      <div className="login-container">
        <div className="login-form-container">
          <h2 className="login-title">Log In</h2>
          <form className="login-form" onSubmit={login}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" className="login-button">
              Log In
            </button>
          </form>
          {/* Added Guest Login Button [NEW] */}
          <button
            type="button"
            onClick={loginAsGuest}
            className="guest-login-button"
            disabled={guestLoading}
          >
            {guestLoading ? "Signing in..." : "Log in as Guest"}
          </button>
          <div className="login-footer">
            <p>
              Don't have an account? <Link to="/signup">Sign up</Link>
            </p>
          </div>
        </div>
        <div className="login-image">
          <img src={LoginVector} alt="Login Vector" />
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
