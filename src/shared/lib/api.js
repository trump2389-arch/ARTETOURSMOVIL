const rawApiUrl = String(import.meta.env.VITE_API_URL || "").trim();
const resolvedRawApiUrl =
  rawApiUrl && !/^https?:\/\//i.test(rawApiUrl) && !rawApiUrl.includes(".") && !rawApiUrl.startsWith("localhost")
    ? `https://${rawApiUrl}.onrender.com`
    : rawApiUrl;
const configuredApiUrl = resolvedRawApiUrl
  ? (/^https?:\/\//i.test(resolvedRawApiUrl) ? resolvedRawApiUrl : `https://${resolvedRawApiUrl}`)
  : "";
const apiUrlLooksLikeUrl = /^https?:\/\/[^/\s]+/i.test(configuredApiUrl);
export const API_URL = (apiUrlLooksLikeUrl ? configuredApiUrl : "http://localhost:3000").replace(/\/$/, "");
export const isApiConfigured = apiUrlLooksLikeUrl;

const publicAuthPaths = new Set(["/auth/login", "/auth/quick-role", "/auth/register", "/auth/forgot-password"]);

export function warmUpApi() {
  if (!isApiConfigured || typeof window === "undefined") return;
  fetch(`${API_URL}/health`, { method: "GET", cache: "no-store" }).catch(() => {});
}

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const isBinaryBody = options.body instanceof Blob;
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", isBinaryBody ? options.body.type : "application/json");
  }
  const { responseType, ...requestOptions } = options;

  const accessToken = publicAuthPaths.has(path)
    ? null
    : window.localStorage.getItem("artetours_access_token");
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  } else {
    headers.delete("Authorization");
  }

  let response = null;
  let lastError = null;
  const maxAttempts = isBinaryBody ? 1 : 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      response = await fetch(`${API_URL}${path}`, { ...requestOptions, headers });
      if (!TRANSIENT_STATUSES.has(response.status) || attempt === maxAttempts - 1) {
        lastError = null;
        break;
      }
    } catch (err) {
      lastError = err;
    }
    if (attempt < maxAttempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 2500 : 4500));
    }
  }

  if (lastError || !response) {
    throw new Error(
      `No se pudo conectar con la API (${API_URL}). Verifica tu conexión a internet o espera 20 segundos mientras despierta el servidor e intenta de nuevo.`
    );
  }

  if (response.status === 401 && accessToken && !publicAuthPaths.has(path)) {
    clearApiSession();
    window.location.assign("/login");
    throw new Error("Tu sesión venció. Inicia sesión nuevamente.");
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error || `Error HTTP ${response.status}`);
  }
  if (response.status === 204) return null;
  if (responseType === "blob") return response.blob();
  return response.json();
}

export const api = {
  get: (path) => apiRequest(path),
  getBlob: (path) => apiRequest(path, { responseType: "blob" }),
  post: (path, body) => apiRequest(path, { method: "POST", body: JSON.stringify(body) }),
  postFile: (path, file) => apiRequest(path, { method: "POST", body: file }),
  put: (path, body) => apiRequest(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: (path, body) => apiRequest(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (path, body) =>
    apiRequest(path, {
      method: "DELETE",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
};

export function clearApiSession() {
  window.localStorage.removeItem("artetours_access_token");
  window.localStorage.removeItem("artetours_user");
}
