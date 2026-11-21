import { createContext, useContext, useEffect, useState } from "react";
import { api, isApiConfigured } from "@/shared/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState(() => {
    if (!isApiConfigured) {
      return { status: "unauthenticated", session: null, user: null, error: null };
    }
    const token = typeof window !== "undefined" ? window.localStorage.getItem("artetours_access_token") : null;
    if (!token) {
      return { status: "unauthenticated", session: null, user: null, error: null };
    }
    const cachedUser = typeof window !== "undefined" ? window.localStorage.getItem("artetours_user") : null;
    let parsedUser = null;
    if (cachedUser) {
      try { parsedUser = JSON.parse(cachedUser); } catch {}
    }
    return {
      status: parsedUser ? "authenticated" : "checking",
      session: { access_token: token },
      user: parsedUser,
      error: null,
    };
  });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    if (!isApiConfigured) {
      window.localStorage.removeItem("artetours_user");
      setState({ status: "unauthenticated", session: null, user: null, error: null });
      return () => { active = false; };
    }

    const accessToken = window.localStorage.getItem("artetours_access_token");
    if (!accessToken) {
      setState({ status: "unauthenticated", session: null, user: null, error: null });
      return () => { active = false; };
    }

    api.get("/auth/me").then((user) => {
      const forcedRole = window.localStorage.getItem("artetours_active_role");
      const mergedUser = forcedRole ? { ...user, roles: [forcedRole] } : user;
      window.localStorage.setItem("artetours_user", JSON.stringify(mergedUser));
      if (active) setState({ status: "authenticated", session: { access_token: accessToken }, user: mergedUser, error: null });
    }).catch((error) => {
      window.localStorage.removeItem("artetours_access_token");
      window.localStorage.removeItem("artetours_user");
      if (active) setState({ status: "unauthenticated", session: null, user: null, error });
    });

    return () => { active = false; };
  }, [retryCount]);

  const retrySession = () => {
    setState({ status: "checking", session: null, user: null, error: null });
    setRetryCount((count) => count + 1);
  };

  return (
    <AuthContext.Provider value={{ ...state, retrySession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider.");
  return context;
}

export function AuthRecoveryMessage({ error, onRetry }) {
  return (
    <div role="alert" className="mx-auto max-w-lg p-6 text-center">
      <p>No se pudo comprobar la sesión. Verifica tu conexión e inténtalo de nuevo.</p>
      {error?.message && <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>}
      <button type="button" className="mt-4 underline" onClick={onRetry}>
        Reintentar
      </button>
    </div>
  );
}
