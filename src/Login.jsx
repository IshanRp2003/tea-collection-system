


import { useState } from "react";

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from "firebase/auth";

import { auth } from "./firebase";
import "./App.css";


export default function Login({ theme, toggleTheme }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
    } catch (err) {
      console.error(err.code);
      setError("Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

async function handlePasswordReset() {
  if (!email.trim()) {
    alert("Please enter your email address first.");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email.trim());
    alert("If the account exists, a reset email will be sent.");
  } catch (err) {
    console.error("Password reset error:", err.code);
    alert("Unable to send reset email. Please try again.");
  }
}

  return (
    <div className={`app ${theme} login-page`}>
      <div className="login-theme-actions">
        <button type="button" className="theme-toggle" onClick={toggleTheme}
          aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
          aria-pressed={theme === "dark"}>
          {theme === "light" ? "🌙 Dark Mode" : "☀️ Light Mode"}
        </button>
      </div>
      <form className="login-card" onSubmit={handleLogin}>
        <h1>🍃 TeaCollect</h1>
        <p>Factory Staff Login</p>

        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Login"}
        </button>
        
<button
  type="button"
  className="reset-btn"
  onClick={handlePasswordReset}
>
  Forgot Password?
</button>

      </form>
    </div>
  );
}
