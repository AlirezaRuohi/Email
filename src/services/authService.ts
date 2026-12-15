export type AuthStatus = "verified" | "denied";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResult {
  status: AuthStatus;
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
  await new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("The request was aborted.", "AbortError"));
      return;
    }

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

  // Mock response only. Replace this rule with the backend response.
  const normalizedPassword = credentials.password.trim();
  return {
    status:
      normalizedPassword.length < 6 || normalizedPassword === "123456"
        ? "denied"
        : "verified",
  };
}
