import { Navigate, useLocation } from "react-router";
import { AuthRecoveryMessage, useAuth } from "@/features/auth/AuthProvider";

export function ProtectedRoute({ children }) {
    const location = useLocation();
    const { status, error, retrySession } = useAuth();

    if (status === "checking") {
        return <div role="status" className="p-6 text-center">Comprobando la sesión...</div>;
    }
    if (status === "error") {
        return <AuthRecoveryMessage error={error} onRetry={retrySession} />;
    }
    if (status !== "authenticated") {
        return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    }

    return <>{children}</>;
}
