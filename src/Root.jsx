
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import App from "./App";
import Login from "./Login";
import "./App.css";

export default function Root() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("teacollect-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("teacollect-theme", theme);
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => current === "light" ? "dark" : "light");
  }

  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setChecking(false);
      }
    );

    return () => unsubscribe();
  }, []);

  if (checking) {
    return <div className={`app ${theme} login-page`}><p role="status">Checking login...</p></div>;
  }

  return user ? <App theme={theme} toggleTheme={toggleTheme} /> : <Login theme={theme} toggleTheme={toggleTheme} />;
}
