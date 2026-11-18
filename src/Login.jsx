import { useState } from "react";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { auth } from "./firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand, ThemeButton } from "@/components/Workspace";
import FadeContent from "@/components/react-bits/FadeContent";

export default function Login({ theme, toggleTheme }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(
        err.code === "auth/too-many-requests"
          ? "Too many attempts. Please wait a moment before trying again."
          : err.code === "auth/network-request-failed"
            ? "Unable to connect. Check your internet connection and try again."
            : "We couldn’t sign you in. Check your email and password.",
      );
    } finally {
      setLoading(false);
    }
  }
  async function resetPassword() {
    setError("");
    setNotice("");
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter your account email above to request a reset link.");
      return;
    }
    setResetting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(
        "If an account exists for that email, a password reset link will arrive shortly.",
      );
    } catch {
      setError("Unable to send the reset email. Please try again shortly.");
    } finally {
      setResetting(false);
    }
  }
  return (
    <div className="login-layout">
      <section className="login-story">
        <Brand />
        <FadeContent trigger="mount" duration={0.8}>
          <div className="story-content">
            <div className="story-tag">
              <span /> A BETTER WAY TO GROW
            </div>
            <h1>
              Rooted in care.
              <br />
              Growing with
              <br />
              <em>every leaf.</em>
            </h1>
            <p>
              From the first delivery to the final report.
              <br />A calmer way to manage your tea collections.
            </p>
            <div className="story-garden" aria-hidden="true">
              <div className="garden-ring" />
              <Sprout className="garden-sprout" />
              <Leaf className="garden-leaf" />
            </div>
            <div className="story-caption">
              <span>01 — CULTIVATE CLARITY</span>
              <p>Good records. Lasting relationships.</p>
            </div>
          </div>
        </FadeContent>
        <footer>
          <Leaf size={15} />

          Made for the people behind the harvest.
        </footer>
      </section>
      <section className="login-main">
        <div className="login-top">
          <span>TEACOLLECT WORKSPACE</span>
          <ThemeButton theme={theme} toggleTheme={toggleTheme} />
        </div>
        <FadeContent trigger="mount" duration={0.6} className="login-form-wrap">
          <div className="login-mark">
            <LockKeyhole size={24} />
          </div>
          <span className="eyebrow">LET’S GET GROWING</span>
          <h2>Welcome back.</h2>
          <p className="login-intro">Sign in to your factory workspace.</p>
          <form className="form-stack" onSubmit={handleLogin}>
            <div className="field">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@yourfactory.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div className="field">
              <div className="password-label">
                <Label htmlFor="password">Password</Label>
                <button
                  type="button"
                  onClick={resetPassword}
                  disabled={loading || resetting}
                >
                  {resetting ? "Sending link…" : "Forgot password?"}
                </button>
              </div>
              <div className="password-input">
                <Input
                  id="password"
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  aria-pressed={visible}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </Button>
              </div>
            </div>
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="inline-notice" role="status">
                {notice}
              </p>
            )}
            <Button className="login-submit" disabled={loading || resetting}>
              {loading ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in to workspace
                  <ArrowRight size={17} />
                </>
              )}
            </Button>
          </form>
          <div className="login-access">
            <ShieldCheck size={18} />
            <p>
              Your workspace is invitation only.
              <br />
              <span>Need access? Contact your factory administrator.</span>
            </p>
          </div>
        </FadeContent>
        <footer className="login-footer">
          <span>TeaCollect</span>
          <span>A little clarity. A better harvest.</span>
        </footer>
      </section>
    </div>
  );
}
