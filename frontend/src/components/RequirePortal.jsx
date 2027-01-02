import React from "react";
import { Navigate } from "react-router";
import { useApp } from "../store/AppContext";

// Where each authenticated role lands.
export const PORTAL_HOME = {
  customer: "/customer",
  worker: "/partner",
  admin: "/admin",
};

/**
 * Client-side route guard for the three portals.
 * Demo-stage auth: checks the mock session in AppContext.
 * When the FastAPI backend lands, this swaps to JWT verification
 * (same contract: authUser.role decides access).
 */
export default function RequirePortal({ role, loginTo, children }) {
  const { apiUser } = useApp();
  // Only a valid backend JWT session authenticates portal access.
  // Legacy localStorage demo sessions (gw-session) are ignored.
  if (apiUser?.role === role) return children;
  // Logged in with the wrong role → send to their own portal.
  if (apiUser) return <Navigate to={PORTAL_HOME[apiUser.role] || "/"} replace />;
  // Not logged in → portal login.
  return <Navigate to={loginTo} replace />;
}
