import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { demoAuthService, type AuthUser } from "./auth";

import { AuthContext, type AuthContextValue } from "./context";
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(
    demoAuthService.restoreSession,
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      login: async (email, password) => {
        const nextUser = await demoAuthService.signIn(email, password);
        queryClient.clear();
        setUser(nextUser);
        return nextUser;
      },
      register: async (name, email, password) => {
        const nextUser = await demoAuthService.registerParticipant(
          name,
          email,
          password,
        );
        queryClient.clear();
        setUser(nextUser);
        return nextUser;
      },
      logout: () => {
        demoAuthService.clearSession();
        queryClient.clear();
        setUser(null);
      },
    }),
    [queryClient, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
