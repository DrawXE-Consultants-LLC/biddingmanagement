import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import axios from "axios";

import { api, getApiErrorMessage } from "../lib/api";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "../lib/tokenStore";

export interface AuthUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
}

interface LoginResponse {
  token: string;
}

interface CurrentUserResponse {
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  sessionError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setSessionError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const currentUser = await api.get<CurrentUserResponse>("/auth/me");
      await api.get("/platform-admin/overview");
      setUser(currentUser.data.user);
      setSessionError(null);
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 401 || error.response?.status === 403)
      ) {
        clearAccessToken();
        setUser(null);
      }

      setSessionError(
        getApiErrorMessage(error, "Unable to verify administrator access."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string): Promise<void> => {
    setLoading(true);
    setSessionError(null);

    try {
      const response = await api.post<LoginResponse>("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });

      if (!response.data.token) {
        throw new Error("The server did not return an access token.");
      }

      setAccessToken(response.data.token);
      const currentUser = await api.get<CurrentUserResponse>("/auth/me");
      await api.get("/platform-admin/overview");
      setUser(currentUser.data.user);
    } catch (error: unknown) {
      clearAccessToken();
      setUser(null);
      const message = getApiErrorMessage(error, "Login failed.");
      setSessionError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    clearAccessToken();
    setUser(null);
    setSessionError(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionError, login, logout, refreshSession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }

  return context;
}
