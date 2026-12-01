import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { verifyPassword, createSessionToken, SESSION_COOKIE, sessionCookieOptions, requestIsSecure } from "@/lib/auth";

export async function POST(req: NextRequest) {
  await ensureSeeded();
  const body = await req.json().catch(() => null);
  const email: string = (body?.email ?? "").trim().toLowerCase();
  const password: string = body?.password ?? "";
  const s = await db.settings.findUnique({ where: { id: "main" } });
  if (!s || email !== s.ownerEmail.toLowerCase() || !verifyPassword(password, s.ownerPassword)) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }
  const token = createSessionToken(s.ownerEmail, s.authSecret);
  const res = NextResponse.json({ ok: true, ownerEmail: s.ownerEmail, token });
  // Cookie is a same-origin convenience; the Bearer token above is the
  // iframe-proof primary credential. Over https we ship SameSite=None so the
  // cookie also survives the cross-site preview iframe.
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(requestIsSecure(req)));
  return res;
}
