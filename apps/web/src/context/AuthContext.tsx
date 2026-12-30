import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { LoginInput, RegisterInput, ThemeId, UserDto } from "@timelens/shared";
import { api } from "../lib/api";
import { useTheme } from "./ThemeContext";

interface AuthContextValue {
  user: UserDto | null;
  loading: boolean;
  storageMode: "postgres" | "dev-json" | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  syncThemePreference: (theme: ThemeId) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<"postgres" | "dev-json" | null>(null);
  const { setTheme } = useTheme();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await api.health();
        if (active) setStorageMode(health.storage);
      } catch {
        // Ignore health check failure during bootstrap
      }
      try {
        const { user: current } = await api.me();
        if (active) {
          setUser(current);
          setTheme(current.theme);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [setTheme]);

  const login = useCallback(
    async (input: LoginInput) => {
      const { user: loggedIn } = await api.login(input);
      setUser(loggedIn);
      setTheme(loggedIn.theme);
    },
    [setTheme]
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const { user: created } = await api.register(input);
      setUser(created);
      setTheme(created.theme);
    },
    [setTheme]
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const syncThemePreference = useCallback(
    async (nextTheme: ThemeId) => {
      setTheme(nextTheme);
      if (!user) return;
      try {
        const { user: updated } = await api.updatePreferences({ theme: nextTheme });
        setUser(updated);
      } catch {
        // Keep local theme applied even if preference sync fails temporarily
      }
    },
    [setTheme, user]
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, storageMode, login, register, logout, syncThemePreference }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
