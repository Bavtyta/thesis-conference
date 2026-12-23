import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthUser } from "./auth";
import { ApiError, apiJson, apiRequest, jsonBody } from "../api";

import { AuthContext, type AuthContextValue } from "./context";

type Profile = {
  id: number;
  full_name: string;
  email: string;
  role: "participant" | "reviewer" | "organizer";
};
const profile = (user: Profile): AuthUser => ({
  id: String(user.id),
  name: user.full_name,
  email: user.email,
  role: user.role === "organizer" ? "admin" : user.role,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    const request = new AbortController();
    void apiJson<Profile>("/auth/me", { signal: request.signal })
      .then((data) => setUser(profile(data)))
      .catch((error: unknown) => {
        if (
          !request.signal.aborted &&
          !(error instanceof ApiError && error.status === 401)
        )
          setWarning(
            "Не удалось проверить сеанс. Вход доступен после восстановления связи.",
          );
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      login: async (email, password) => {
        const nextUser = profile(
          await apiJson<Profile>(
            "/auth/session",
            jsonBody("POST", { email: email.trim(), password }),
          ),
        );
        setWarning("");
        queryClient.clear();
        setUser(nextUser);
        return nextUser;
      },
      register: async (name, email, password) => {
        await apiJson(
          "/auth/register",
          jsonBody("POST", {
            full_name: name.trim(),
            email: email.trim(),
            password,
          }),
        );
        const nextUser = profile(
          await apiJson<Profile>(
            "/auth/session",
            jsonBody("POST", { email: email.trim(), password }),
          ),
        );
        setWarning("");
        queryClient.clear();
        setUser(nextUser);
        return nextUser;
      },
      logout: () => {
        void apiRequest("/auth/session", { method: "DELETE" })
          .then(() => {
            queryClient.clear();
            setUser(null);
            setWarning("");
          })
          .catch(() => setWarning("Не удалось выйти. Повторите попытку."));
      },
    }),
    [queryClient, user],
  );

  if (loading) return <p role="status">Проверяем сеанс…</p>;
  return (
    <AuthContext.Provider value={value}>
      {warning && <p role="alert">{warning}</p>}
      {children}
    </AuthContext.Provider>
  );
}
