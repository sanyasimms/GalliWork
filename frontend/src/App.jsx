import { useCallback, useEffect, useState } from "react";

import { api, getToken, setToken } from "./api.js";
import Dashboard from "./components/Dashboard.jsx";
import Login from "./components/Login.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      setUser(await api.me());
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on sign-out.
    }
    setToken(null);
    setUser(null);
  };

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return <Login onAuthenticated={refreshUser} />;
  }

  return (
    <Dashboard
      user={user}
      onUserChange={setUser}
      onLogout={handleLogout}
    />
  );
}
