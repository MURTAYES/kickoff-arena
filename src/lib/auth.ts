// Owner authentication: scrypt password hashing + HMAC-signed session token.
// The token is delivered to the client in the login JSON body AND as a cookie;
// API routes accept `Authorization: Bearer <token>` first (works inside
// cross-site iframes where SameSite cookies are blocked), cookie as fallback.
import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "turf_owner_session";
const SESSION_TTL = 12 * 3600_000; // 12 hours

export function hashPassword(password: string, salt?: string): string {
  const s = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 32).toString("hex");
  return `${s}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(candidate, "hex"));
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSessionToken(email: string, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + SESSION_TTL })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token: string | undefined, secret: string): { email: string } | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload, secret);
  if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { email: data.email };
  } catch {
    return null;
  }
}

/** Returns the owner email if the cookie carries a valid session, else null. */
export async function getOwnerSession(): Promise<{ email: string } | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const { db } = await import("@/lib/db");
  const settings = await db.settings.findUnique({ where: { id: "main" } });
  if (!settings) return null;
  return verifySessionToken(token, settings.authSecret);
}

/**
 * Request-scoped session check for route handlers.
 * Prefers the `Authorization: Bearer` header (iframe-proof), falls back to cookie.
 */
export async function getOwnerSessionFromRequest(req: NextRequest): Promise<{ email: string } | null> {
  const auth = req.headers.get("authorization");
  const bearer = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : undefined;
  if (bearer) {
    const { db } = await import("@/lib/db");
    const settings = await db.settings.findUnique({ where: { id: "main" } });
    if (settings) {
      const ok = verifySessionToken(bearer, settings.authSecret);
      if (ok) return ok;
    }
  }
  return getOwnerSession();
}

export function sessionCookieOptions(secure = false) {
  return {
    httpOnly: true,
    path: "/",
    maxAge: SESSION_TTL / 1000,
    // Over https (sandbox preview) the app renders inside a cross-site iframe;
    // SameSite=None + Secure is the only cookie form that survives there.
    // Plain http (local dev) must stay Lax — browsers reject None without Secure.
    sameSite: (secure ? "none" : "lax") as "none" | "lax",
    secure,
  };
}

/** True when the request arrived over https (directly or via the preview proxy). */
export function requestIsSecure(req: NextRequest): boolean {
  if (req.nextUrl.protocol === "https:") return true;
  return (req.headers.get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https";
}
