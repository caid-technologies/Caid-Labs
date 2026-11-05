"use client";

import { createContext, useContext } from "react";

type AuthIdentity = { url: string; publishableKey: string };
const AuthContext = createContext<AuthIdentity | null>(null);

// Only public provider configuration crosses this server/client boundary.
export function AuthProvider({
  identity,
  children,
}: {
  identity: AuthIdentity;
  children: React.ReactNode;
}) {
  return (
    <AuthContext.Provider value={identity}>{children}</AuthContext.Provider>
  );
}

export function useAuthIdentity() {
  const identity = useContext(AuthContext);
  if (!identity) throw new Error("Sign-in is not configured.");
  return identity;
}
