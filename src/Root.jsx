
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import App from "./App";
import Login from "./Login";

export default function Root() {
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
    return <p>Checking login...</p>;
  }

  return user ? <App /> : <Login />;
}
