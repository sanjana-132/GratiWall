import axios from "axios";

/**
 * Pre-configured axios instance for the GratiWall SPA.
 * - relative baseURL so all requests stay on the same origin (Caddy gateway)
 * - withCredentials so the httpOnly `gratiwall_token` cookie is sent when the
 *   browser allows it
 *
 * Auth fallback: login/register also return the JWT in the response body. We
 * store it in localStorage and attach it as `Authorization: Bearer` on every
 * request. The backend's getTokenFromRequest accepts EITHER the cookie or the
 * header. This double approach keeps the secure httpOnly cookie path when it
 * works, but still authenticates requests when the cookie can't be sent —
 * which happens inside sandboxed/cross-origin preview iframes where SameSite
 * cookies are stripped from XHR subrequests.
 */
export const api = axios.create({
  baseURL: "",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// localStorage key under which we keep the JWT returned by login/register.
const TOKEN_STORAGE_KEY = "gratiwall_token";

// Read the saved JWT from localStorage. Returns null during server-side rendering or when none is stored.
export function getStoredToken(): string | null {
  // Guard against running on the server, where `window` is undefined.
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    // Storage can be blocked by privacy settings — treat as "no token".
    return null;
  }
}

// Save (or clear) the JWT in localStorage so it survives page reloads.
export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* ignore storage errors */
  }
}

// Attach the Authorization header on every request if we have a stored token.
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers = config.headers ?? {};
    (config.headers as any).Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Auth endpoints that legitimately return 401 and handle it themselves
 * (login/register/me). The global 401 interceptor must NOT redirect to the
 * sign-in screen for these — e.g. a wrong password on login should show an
 * inline error, not bounce the user around.
 */
const SELF_HANDLED_AUTH_PATHS = ["/api/auth/login", "/api/auth/register", "/api/auth/me"];

let sessionExpiredHandler: (() => void) | null = null;

/**
 * Register the handler the interceptor calls when a data endpoint rejects the
 * session with 401. Registered by the app shell (page.tsx) to avoid a circular
 * import between api.ts and store.ts.
 */
export function registerSessionExpiredHandler(fn: () => void) {
  sessionExpiredHandler = fn;
}

// Response interceptor: pass successful responses through unchanged, but on a
// 401 from a data endpoint (not login/register/me) treat the session as expired.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // Strip the query string so path matching works (e.g. /api/users/recipients?category=...).
      const url = (error.config?.url || "").split("?")[0];
      const isSelfHandled = SELF_HANDLED_AUTH_PATHS.some((p) => url === p || url.startsWith(p + "/"));
      // For data endpoints (recipients, appreciations, admin, etc.) a 401 means
      // the stored session is no longer valid. Clear the stored token and sync
      // the store so the user isn't left stuck on a page showing "Unauthorized".
      if (!isSelfHandled) {
        setStoredToken(null);
        if (sessionExpiredHandler) {
          try {
            sessionExpiredHandler();
          } catch {
            /* ignore handler errors */
          }
        }
      }
    }
    return Promise.reject(error);
  },
);

/**
 * Extract a friendly error message from an axios error response.
 * Falls back to a generic message when the backend didn't send one.
 */
export function apiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as any;
    const url = (err.config?.url || "").split("?")[0];
    const isAuthEndpoint = SELF_HANDLED_AUTH_PATHS.some((p) => url === p);
    // Prefer the backend's own error message if it sent one.
    if (data && typeof data === "object") {
      const msg = (data.error || data.message) as string | undefined;
      if (msg && typeof msg === "string") {
        // Translate a bare "Unauthorized" on a data endpoint into something
        // the user can act on. The global interceptor will also redirect them
        // to sign-in.
        if (msg.toLowerCase() === "unauthorized" && !isAuthEndpoint) {
          return "Your session has expired. Please sign in again.";
        }
        return msg;
      }
    }
    // Backend didn't send a message — fall back to a friendly one based on the HTTP status.
    if (err.response?.status === 401) {
      return isAuthEndpoint
        ? "Invalid email or password"
        : "Your session has expired. Please sign in again.";
    }
    if (err.response?.status === 403) return "You are not allowed to do that";
    if (err.code === "ERR_NETWORK") return "Network error — please check your connection";
  }
  return fallback;
}
