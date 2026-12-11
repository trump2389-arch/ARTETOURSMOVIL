import { api, clearApiSession, isApiConfigured } from "@/shared/lib/api";
import { getHomeRouteForRole, normalizeUserRole } from "@/features/admin/layout/layoutServices";

function requireApiConfig() {
  if (!isApiConfigured) {
    throw new Error("Configura VITE_API_URL para conectar con la API y PostgreSQL.");
  }
}

export const authServices = {
  logout: async () => {
    clearApiSession();
    window.localStorage.removeItem("artetours_active_role");
    window.location.replace("/");
  },

  login: async ({ correo, password, redirectTo = null }) => {
    requireApiConfig();
    const data = await api.post("/auth/login", { email: correo, password });
    const session = data?.session;
    if (!session?.access_token || !data?.user) {
      throw new Error("El inicio de sesión no devolvió una sesión válida.");
    }
    window.localStorage.removeItem("artetours_active_role");
    window.localStorage.setItem("artetours_access_token", session.access_token);
    window.localStorage.setItem("artetours_user", JSON.stringify(data.user));
    const resolvedRole = normalizeUserRole(data.user);
    const homeRoute = getHomeRouteForRole(data.user);
    const isAdminOnlyPath = redirectTo && (redirectTo.startsWith("/dashboard") || redirectTo.startsWith("/admin"));
    const isGuideOnlyPath = redirectTo && redirectTo.startsWith("/guia");
    const isTouristOnlyPath = redirectTo && redirectTo.startsWith("/turista");
    const isCustomRole = !["ADMINISTRADOR", "GUIA", "TURISTA"].includes(resolvedRole);
    const roleMatchesRedirect =
      ((resolvedRole === "ADMINISTRADOR" || isCustomRole) && isAdminOnlyPath) ||
      (resolvedRole === "GUIA" && isGuideOnlyPath) ||
      (resolvedRole === "TURISTA" && isTouristOnlyPath);
    const targetRoute = redirectTo && roleMatchesRedirect ? redirectTo : homeRoute;
    window.location.href = targetRoute;
    return data;
  },

  register: async (payload) => {
    requireApiConfig();
    const data = await api.post("/auth/register", {
      email: payload.usuario.correo,
      password: payload.usuario.password,
      profile: {
        nombre: payload.usuario.nombre,
        apellido: payload.usuario.apellido,
        telefono: payload.usuario.telefono,
        estado: "ACTIVO",
        rol: payload.usuario.rol || "TURISTA",
        turista: payload.turista
          ? {
              ...payload.turista,
              fecha_nacimiento: payload.turista.fecha_nacimiento || null,
            }
          : undefined,
        guia: payload.guia
          ? {
              ...payload.guia,
              fecha_nacimiento: payload.guia.fecha_nacimiento || null,
            }
          : undefined,
      },
    });
    return data;
  },

  forgotPassword: async (email) => {
    requireApiConfig();
    return api.post("/auth/forgot-password", { email: String(email || "").trim().toLowerCase() });
  },

  validateResetToken: async (token) => {
    requireApiConfig();
    return api.get(`/auth/reset-password/validate?token=${encodeURIComponent(token)}`);
  },

  confirmResetPassword: async ({ token, newPassword }) => {
    requireApiConfig();
    return api.post("/auth/reset-password", { token, newPassword });
  },

  validatePasswordStrength: (password) => {
    if (!password || password.length < 8) return false;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);
    return hasUpper && hasLower && hasNumber;
  },

  validatePasswordsMatch: (password, confirmPassword) => {
    return Boolean(password && confirmPassword && password === confirmPassword);
  },
};

export async function currentUser() {
  requireApiConfig();
  if (!window.localStorage.getItem("artetours_access_token")) return null;
  return api.get("/auth/me");
}
