import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Toaster } from "sonner";
import { auth } from "./firebase";
import App from "./App";
import Login from "./Login";
import { ADMIN_UID } from "./lib/settlements";
import { Button } from "./components/ui/button";
import "./App.css";

export default function Root() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("teacollect-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("teacollect-theme", theme); } catch { /* Optional preference only. */ }
  }, [theme]);

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser);
    setChecking(false);
  }), []);

  const toggleTheme = () => setTheme((current) => current === "light" ? "dark" : "light");
  const isAdmin = user?.uid === ADMIN_UID;

  return <>
    {checking ? (
      <div className="loading-screen"><p role="status">Checking sign-in…</p></div>
    ) : !user ? (
      <Login theme={theme} toggleTheme={toggleTheme} />
    ) : isAdmin ? (
      <App theme={theme} toggleTheme={toggleTheme} />
    ) : (
      <div className="loading-screen">
        <div role="alert">
          <h1>Access restricted</h1>
          <p>This account is not authorized to use TeaCollect.</p>
          <Button onClick={() => signOut(auth)}>Sign out</Button>
        </div>
      </div>
    )}
    <Toaster theme={theme} richColors closeButton position="top-right" />
  </>;
}
