import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { dhakaNow } from "@/lib/tz";
import { getWeather } from "@/lib/pricing";

export async function GET() {
  await ensureSeeded();
  const s = await db.settings.findUnique({ where: { id: "main" } });
  if (!s) return NextResponse.json({ error: "not configured" }, { status: 500 });
  const now = dhakaNow();
  const weather = await getWeather(now.date);
  return NextResponse.json({
    turfName: s.turfName,
    location: s.location,
    tagline: s.tagline,
    ownerPhone: s.ownerPhone,
    advanceEnabled: s.advanceEnabled,
    advancePercent: s.advancePercent,
    openHour: s.openHour,
    closeHour: s.closeHour,
    today: now.date,
    weather,
  });
}
