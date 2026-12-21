export type AuthStatus = "verified" | "denied";

export interface AuthUser {
  email: string;
  name: string;
}

export interface SessionState {
  user: AuthUser | null;
  token: string | null;
}

const SESSION_STORAGE_KEY = "ustmb.mail.session.v1";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // ۸ ساعت کاری
/** Only set when a real backend is wired: "production" uses fetch() instead of the dev adapter. */
const AUTH_MODE: "mock" | "backend" =
  (import.meta.env.VITE_AUTH_MODE as "mock" | "backend" | undefined) ?? "mock";
const AUTH_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

/**
 * Session storage keeps the user identity so a refresh does not drop the
 * signed-in state. The token is never logged or sent to third parties.
 */
export function readSession(): SessionState | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionState & { expiresAt?: number };
    if (!parsed.user || !parsed.expiresAt) return null;
    if (Date.now() > parsed.expiresAt) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return { user: parsed.user, token: parsed.token };
  } catch {
    return null;
  }
}

export function writeSession(user: AuthUser, token?: string | null): SessionState {
  // Development adapter: the session marker is a random local id, never a
  // credential. A backend adapter passes the token it received instead.
  const sessionToken = token ?? `dev-${Math.random().toString(36).slice(2)}`;
  const session = { user, token: sessionToken, expiresAt: Date.now() + SESSION_TTL_MS };
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* storage may be unavailable in private mode; the session still lives in memory */
  }
  return { user, token: sessionToken };
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResult {
  status: AuthStatus;
  user?: AuthUser;
  message?: string;
  /** Session token issued by the service (null in the development adapter). */
  token?: string | null;
}

/**
 * Temporary authentication adapter.
 *
 * The UI talks only to this service, not to mock rules directly. When the
 * backend is ready, replace this implementation with fetch() while keeping
 * the same contract. The delay simulates a pending server response.
 */
export async function authenticateLogin(
  credentials: LoginCredentials,
  signal?: AbortSignal,
): Promise<LoginResult> {
  if (signal?.aborted) {
    throw new DOMException("The request was aborted.", "AbortError");
  }

  // The artificial latency belongs to the development adapter only: a real
  // backend adapter must answer as fast as the network allows.
  const simulateLatency = () =>
    new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(new DOMException("The request was aborted.", "AbortError"));
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, 900);
      signal?.addEventListener("abort", onAbort, { once: true });
    });

  if (AUTH_MODE === "backend" && AUTH_BASE_URL) {
    try {
      const response = await fetch(`${AUTH_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
        signal,
      });
      if (!response.ok) {
        return {
          status: "denied",
          message:
            response.status === 401
              ? "نام کاربری یا رمز عبور نادرست است."
              : "سرویس احراز هویت پاسخ نداد. دوباره تلاش کنید.",
        };
      }
      const data = (await response.json()) as { token?: string; user?: AuthUser };
      if (!data.user) return { status: "denied", message: "پاسخ سرور نامعتبر بود." };
      return { status: "verified", user: data.user, token: data.token ?? null };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw error;
      return { status: "denied", message: "خطای شبکه در ارتباط با سرویس ورود." };
    }
  }

  // Development adapter: accepts any password >= 6 chars except 123456.
  // This rule is NOT a real credential check and must not ship as production auth.
  await simulateLatency();
  const normalizedPassword = credentials.password.trim();
  if (normalizedPassword.length < 6 || normalizedPassword === "123456") {
    return { status: "denied", message: "رمز عبور حداقل ۶ نویسه است." };
  }
  return {
    status: "verified",
    user: { email: credentials.email.trim(), name: credentials.email.split("@")[0] ?? "" },
    token: null,
  };
}
