import { Navigate, useLocation } from "react-router";
import { AuthRecoveryMessage, useAuth } from "@/features/auth/AuthProvider";

export function PublicRoute({ children }) {
    const location = useLocation();
    const { status, error, retrySession } = useAuth();

    if (status === "checking") {
        return <div role="status" className="p-6 text-center">Comprobando la sesión...</div>;
    }
    if (status === "error") {
        return <AuthRecoveryMessage error={error} onRetry={retrySession} />;
    }

    const publicOnlyRoutes = ["/login", "/register", "/forgot-password"];

    if (status === "authenticated" && publicOnlyRoutes.includes(location.pathname)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <>{children}</>;
}
