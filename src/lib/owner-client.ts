// Client-side owner API helper.
// Stores the HMAC session token at THREE layers, because the preview runs the
// app inside a cross-site iframe where storage can be blocked:
//   1. module memory      — always works for the live SPA session
//   2. sessionStorage     — survives reloads when allowed
//   3. localStorage       — survives browser restarts when allowed
// The token also rides as a cookie (SameSite=None+Secure over https) as a
// last-resort fallback for API routes.

import { AUTH_EXPIRED_EVENT } from "@/lib/boot";

export const TOKEN_KEY = "kickoff_owner_token";
export const TOKEN_KEY_SESSION = "kickoff_owner_token_s";

/** Layer 1: module memory — immune to storage blocking. */
let memToken: string | null = null;

export function getToken(): string | null {
  if (memToken) return memToken;
  if (typeof window === "undefined") return null;
  for (const key of [TOKEN_KEY_SESSION, TOKEN_KEY]) {
    try {
      const v = window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
      if (v) {
        memToken = v;
        return v;
      }
    } catch {
      /* storage blocked — memory layer still covers the live session */
    }
  }
  return null;
}

export function setToken(token: string) {
  memToken = token;
  for (const [key, store] of [
    [TOKEN_KEY, "local"],
    [TOKEN_KEY_SESSION, "session"],
  ] as const) {
    try {
      (store === "local" ? window.localStorage : window.sessionStorage).setItem(key, token);
    } catch {
      /* blocked — fine, other layers hold the token */
    }
  }
}

export function clearToken() {
  memToken = null;
  for (const [key, store] of [
    [TOKEN_KEY, "local"],
    [TOKEN_KEY_SESSION, "session"],
  ] as const) {
    try {
      (store === "local" ? window.localStorage : window.sessionStorage).removeItem(key);
    } catch {
      /* noop */
    }
  }
}

export class AuthError extends Error {
  constructor() {
    super("Session expired — please sign in again");
    this.name = "AuthError";
  }
}

/** fetch wrapper for /api/owner/* — attaches the Bearer token, throws AuthError on 401. */
export async function ownerFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    const hadToken = Boolean(getToken());
    clearToken();
    // Only alert when a stored credential actually expired; a plain
    // logged-out visit should land on the login screen silently.
    if (hadToken && typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    throw new AuthError();
  }
  return res;
}
