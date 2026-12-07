import { supabase } from "@/lib/supabase";

export function getApiBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  if (!raw) {
    return "http://localhost:8000";
  }
  let url = raw.replace(/\/+$/, "");
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `https://${url}`;
  }
  return url;
}

export const API_BASE = getApiBaseUrl();

export function getGuestSessionId(): string {
  if (typeof window === "undefined") return "guest_session_default";
  try {
    let sid = localStorage.getItem("skillscatalyst_guest_session_id");
    if (!sid || sid === "undefined" || sid === "null") {
      sid = "guest_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now();
      localStorage.setItem("skillscatalyst_guest_session_id", sid);
    }
    return sid;
  } catch {
    return "guest_session_default";
  }
}

/**
 * Extracts raw underlying guest ID without signature for direct Supabase DB queries
 * (e.g., 'guest_abc123' from 'guest_abc123.signature').
 */
export function getRawGuestSessionId(): string {
  const sid = getGuestSessionId();
  if (sid && sid.startsWith("guest_") && sid.includes(".")) {
    return sid.split(".")[0];
  }
  return sid;
}

/**
 * Stores HMAC-signed guest session token issued by FastAPI backend.
 * Never generates a fresh client ID once a signed token exists.
 */
export function storeGuestSessionToken(token: string | null | undefined): void {
  if (typeof window === "undefined" || !token) return;
  const cleaned = token.trim();
  if (cleaned && cleaned !== "undefined" && cleaned !== "null" && cleaned !== "guest_session_default") {
    try {
      localStorage.setItem("skillscatalyst_guest_session_id", cleaned);
    } catch {}
  }
}

/**
 * Inspects response headers for 'X-Guest-Session-Token' and updates local storage if present.
 */
export function handleGuestTokenFromResponse(res: Response | XMLHttpRequest | null | undefined): void {
  if (typeof window === "undefined" || !res) return;
  try {
    let token: string | null = null;
    if ("headers" in res && res.headers && typeof res.headers.get === "function") {
      token = res.headers.get("X-Guest-Session-Token") || res.headers.get("x-guest-session-token");
    } else if ("getResponseHeader" in res && typeof (res as XMLHttpRequest).getResponseHeader === "function") {
      token = (res as XMLHttpRequest).getResponseHeader("X-Guest-Session-Token") || (res as XMLHttpRequest).getResponseHeader("x-guest-session-token");
    }
    if (token) {
      storeGuestSessionToken(token);
    }
  } catch {}
}

let refreshPromise: Promise<boolean> | null = null;

/**
 * Attempts a debounced session refresh with Supabase auth.
 * Concurrent 401s share a single refresh attempt to prevent token stampedes.
 */
async function attemptSessionRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (!error && data?.session?.access_token) {
        return true;
      }
    } catch {}
    return false;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

/**
 * Purges local session tokens and signs out of Supabase when an auth session is definitively invalid.
 */
export function purgeUnauthenticatedSession(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("skillscatalyst_user_session");
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("skillscatalyst_") || key.startsWith("sc_") || key.startsWith("sb-"))) {
        localStorage.removeItem(key);
      }
    }
    supabase.auth.signOut().catch(() => {});
  } catch {}
}

/**
 * Centralized fetch wrapper for FastAPI backend API calls.
 * Automatically captures X-Guest-Session-Token and handles resilient 401 auth refresh & retry.
 */
export interface ApiFetchInit extends RequestInit {
  /** Request timeout in milliseconds before aborting. Set to 0 to disable. */
  timeoutMs?: number;
}

const DEFAULT_API_TIMEOUT_MS = 30_000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  timeoutMs: number
): Promise<Response> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return fetch(input, init);
  }

  const controller = new AbortController();
  const callerSignal = init?.signal;

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason);
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    controller.abort(
      typeof DOMException !== "undefined"
        ? new DOMException(`Request timed out after ${timeoutMs}ms`, "TimeoutError")
        : new Error(`Request timed out after ${timeoutMs}ms`)
    );
  }, timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
    if (callerSignal) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  }
}

export async function apiFetch(input: RequestInfo | URL, init?: ApiFetchInit): Promise<Response> {
  const { timeoutMs = DEFAULT_API_TIMEOUT_MS, ...requestInit } = init ?? {};
  const hasInit = Object.keys(requestInit).length > 0;
  const baseInit: RequestInit | undefined = hasInit ? requestInit : undefined;

  const res = await fetchWithTimeout(input, baseInit, timeoutMs);
  handleGuestTokenFromResponse(res);

  // Resilient 401 handling:
  // Instead of instantly destroying the session on transient clock skew or expiration,
  // attempt to refresh the session and retry the request once.
  if (res.status === 401 && typeof window !== "undefined") {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      let newToken: string | undefined;
      try {
        const { data } = await supabase.auth.getSession();
        newToken = data.session?.access_token;
      } catch {}

      if (newToken) {
        const headers = new Headers(baseInit?.headers);
        headers.set("Authorization", `Bearer ${newToken}`);
        const retryRes = await fetchWithTimeout(input, { ...baseInit, headers }, timeoutMs);
        handleGuestTokenFromResponse(retryRes);
        if (retryRes.status !== 401) {
          return retryRes;
        }
      }
    }

    // If refresh failed or retried request still returned 401, purge stale session
    purgeUnauthenticatedSession();
  }

  return res;
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "x-session-id": getGuestSessionId(),
  };
  try {
    const { data } = await supabase.auth.getSession();
    let session = data.session;

    // Auto-refresh token if expired or expiring within 30 seconds
    if (session && session.expires_at) {
      const nowSec = Date.now() / 1000;
      const isExpiringSoon = nowSec >= session.expires_at - 30;
      if (isExpiringSoon) {
        const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
        if (!refreshErr && refreshed.session) {
          session = refreshed.session;
        } else if (nowSec >= session.expires_at) {
          // Only invalidate local session pointer if the token is strictly past expiry
          session = null;
        }
      }
    }

    const token = session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}
