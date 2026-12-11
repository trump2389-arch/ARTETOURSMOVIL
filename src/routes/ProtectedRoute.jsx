import { Navigate, useLocation, useNavigate } from "react-router";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { AuthRecoveryMessage, useAuth } from "@/features/auth/AuthProvider";
import {
    getHomeRouteForRole,
    normalizeUserRole,
    userHasAnyPermission,
} from "@/features/admin/layout/layoutServices";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/shared/components/ui/card";

export function ProtectedRoute({ children, allowedRoles = null, requiredPermissions = null }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { status, user, error, retrySession } = useAuth();

    if (status === "checking") {
        return <div role="status" className="p-6 text-center">Comprobando la sesión...</div>;
    }
    if (status === "error") {
        return <AuthRecoveryMessage error={error} onRetry={retrySession} />;
    }
    if (status !== "authenticated") {
        return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    }

    const activeRole = normalizeUserRole(user);
    const normalizedAllowed = Array.isArray(allowedRoles)
        ? allowedRoles.map((r) => String(r).toUpperCase())
        : [];
    const roleMatches = normalizedAllowed.length === 0 || normalizedAllowed.includes(activeRole);
    const isCustomRole = !["ADMINISTRADOR", "GUIA", "TURISTA"].includes(activeRole);
    const permissionMatches =
        isCustomRole &&
        Array.isArray(requiredPermissions) &&
        requiredPermissions.length > 0 &&
        userHasAnyPermission(user, requiredPermissions);

    if (!roleMatches && !permissionMatches) {
        const authorizedRoute = getHomeRouteForRole(user);
        return (
            <div className="min-h-screen flex items-center justify-center bg-background p-4">
                <Card className="w-full max-w-md border-destructive/30 shadow-lg">
                    <CardHeader className="text-center space-y-2">
                        <div className="mx-auto w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
                            <ShieldAlert className="h-7 w-7 text-destructive" />
                        </div>
                        <CardTitle className="text-xl">403 — Acceso Denegado</CardTitle>
                        <CardDescription>
                            Tu cuenta tiene asignado el rol <strong>{activeRole}</strong> y no cuenta con los permisos necesarios para acceder a la ruta <code>{location.pathname}</code>.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="text-xs text-center text-muted-foreground">
                        Todos los permisos son validados según tu rol en PostgreSQL. Si necesitas privilegios sobre este módulo, solicita al Administrador Principal que los marque en la configuración de tu rol.
                    </CardContent>
                    <CardFooter className="flex justify-center">
                        <Button type="button" onClick={() => navigate(authorizedRoute, { replace: true })} className="gap-2">
                            <ArrowLeft className="h-4 w-4" />
                            Ir a mi módulo autorizado
                        </Button>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    return <>{children}</>;
}
