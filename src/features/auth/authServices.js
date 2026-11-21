import { api, clearApiSession, isApiConfigured } from "@/shared/lib/api";

function requireApiConfig() {
  if (!isApiConfigured) {
    throw new Error("Configura VITE_API_URL para conectar con la API y PostgreSQL.");
  }
}

export const authServices = {
  logout: async () => {
    clearApiSession();
    window.localStorage.removeItem("artetours_active_role");
    window.location.assign("/login");
  },

  login: async ({ correo, password, redirectTo = "/dashboard", preferredRole = null }) => {
    requireApiConfig();
    const data = await api.post("/auth/login", { email: correo, password });
    const session = data?.session;
    if (!session?.access_token || !data?.user) {
      throw new Error("El inicio de sesión no devolvió una sesión válida.");
    }
    const userToStore = preferredRole
      ? { ...data.user, roles: [preferredRole] }
      : data.user;
    window.localStorage.setItem("artetours_access_token", session.access_token);
    window.localStorage.setItem("artetours_user", JSON.stringify(userToStore));
    if (preferredRole) {
      window.localStorage.setItem("artetours_active_role", preferredRole);
    } else {
      window.localStorage.removeItem("artetours_active_role");
    }
    window.location.href = redirectTo;
    return data;
  },

  quickLoginByRole: async (roleName, redirectTo = "/dashboard") => {
    requireApiConfig();
    const data = await api.post("/auth/quick-role", { role: roleName });
    const session = data?.session;
    if (!session?.access_token || !data?.user) {
      throw new Error("No se pudo iniciar sesión con el rol seleccionado.");
    }
    const normalizedRole = String(roleName || "ADMINISTRADOR").toUpperCase();
    const userWithRole = { ...data.user, roles: [normalizedRole] };
    window.localStorage.setItem("artetours_access_token", session.access_token);
    window.localStorage.setItem("artetours_user", JSON.stringify(userWithRole));
    window.localStorage.setItem("artetours_active_role", normalizedRole);
    window.location.href = redirectTo;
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
        rol: payload.usuario.rol,
        turista: {
          ...payload.turista,
          fecha_nacimiento: payload.turista.fecha_nacimiento || null,
        },
      },
    });
    window.location.href = "/login";
    return data;
  },

  forgotPassword: async (email) => {
    requireApiConfig();
    return api.post("/auth/forgot-password", { email });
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
