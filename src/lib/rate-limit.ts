import { NextRequest, NextResponse } from "next/server";

// shortcut: in-memory per-process limiter, swap for Redis/Upstash when scaling past 1 instance
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(req: NextRequest, scope: string, max: number, windowMs: number): NextResponse | null {
  const now = Date.now();
  if (buckets.size > 2000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  const key = `${scope}:${ip}`;
  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  if (entry.count >= max) {
    return NextResponse.json({ error: "Too many requests — please wait a moment" }, { status: 429 });
  }
  entry.count++;
  return null;
}
