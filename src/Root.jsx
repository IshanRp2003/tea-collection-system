import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import App from "./App";
import Login from "./Login";
import AccountHome from "./components/AccountHome";
import { Brand } from "./components/Workspace";
import { Toaster } from "sonner";
import { ADMIN_UID } from "./lib/settlements";
import { useLiveDoc } from "./hooks/useLiveData";
import SupplierDashboard from "./components/SupplierDashboard";
import "./App.css";

export default function Root() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("teacollect-theme") === "dark"
        ? "dark"
        : "light";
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
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }

  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setChecking(false);
    });

    return () => unsubscribe();
  }, []);

  if (checking) {
    return (
      <div className="loading-screen">
        <div>
          <Brand />
          <p role="status">Opening your workspace…</p>
        </div>
      </div>
    );
  }

  // This UID mirrors the existing isAdmin() rule in firestore.rules.
  // Client routing is presentation only; Firestore remains the access authority.
  const isAdmin = user?.uid === ADMIN_UID;
  return (
    <>
      {user ? (
        isAdmin ? (
          <App theme={theme} toggleTheme={toggleTheme} />
        ) : (
          <MemberWorkspace
            key={user.uid}
            user={user}
            theme={theme}
            toggleTheme={toggleTheme}
          />
        )
      ) : (
        <Login theme={theme} toggleTheme={toggleTheme} />
      )}
      <Toaster theme={theme} richColors closeButton position="top-right" />
    </>
  );
}

function MemberWorkspace({ user, theme, toggleTheme }) {
  const profile = useLiveDoc("users", user.uid);
  if (profile.loading)
    return (
      <div className="loading-screen">
        <p role="status">Loading account access…</p>
      </div>
    );
  if (profile.data?.role === "supplier" && profile.data.supplierId)
    return (
      <SupplierDashboard
        key={profile.data.supplierId}
        user={user}
        profile={profile.data}
        theme={theme}
        toggleTheme={toggleTheme}
      />
    );
  if (profile.data?.role === "staff")
    return <App role="staff" theme={theme} toggleTheme={toggleTheme} />;
  return (
    <AccountHome
      user={user}
      theme={theme}
      toggleTheme={toggleTheme}
      accessError={profile.error}
    />
  );
}
