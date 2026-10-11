"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, getAccessToken, setAccessToken } from "@/lib/api";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  verified: boolean;
  onboarded: boolean;
};

type Context = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, totpCode?: string) => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<Context | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const data = await api.post<{ user: AuthUser; accessToken: string }>("/api/auth/refresh");
      setAccessToken(data.accessToken);
      setUser(data.user);
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (getAccessToken()) {
      api
        .get<any>("/api/users/me")
        .then((data) =>
          setUser({
            id: data.id,
            name: data.name,
            email: data.email,
            role: data.role,
            avatarUrl: data.avatarUrl,
            verified: Boolean(data.identityVerifiedAt),
            onboarded: Boolean(data.onboardingCompletedAt),
          }),
        )
        .catch(() => refresh())
        .finally(() => setLoading(false));
    } else {
      void refresh();
    }
  }, []);

  const value = useMemo<Context>(
    () => ({
      user,
      loading,
      login: async (email, password, totpCode) => {
        const data = await api.post<{ user: AuthUser; accessToken: string }>("/api/auth/login", {
          email,
          password,
          totpCode,
        });
        setAccessToken(data.accessToken);
        setUser(data.user);
        return data.user;
      },
      register: async (name, email, password) => {
        const data = await api.post<{ user: AuthUser; accessToken: string }>("/api/auth/register", {
          name,
          email,
          password,
        });
        setAccessToken(data.accessToken);
        setUser(data.user);
        return data.user;
      },
      logout: async () => {
        await api.post("/api/auth/logout").catch(() => undefined);
        setAccessToken(null);
        setUser(null);
      },
      refresh,
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
};
