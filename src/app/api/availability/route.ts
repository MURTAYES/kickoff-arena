import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, purgeExpiredHolds } from "@/lib/seed";
import { priceDay } from "@/lib/pricing";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  await purgeExpiredHolds();
  const sp = req.nextUrl.searchParams;
  const date = sp.get("date");
  const duration = Number(sp.get("duration") ?? 60);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }
  if (duration !== 60 && duration !== 90) {
    return NextResponse.json({ error: "Duration must be 60 or 90" }, { status: 400 });
  }
  const { slots, weather, occupancyPct, openHour, closeHour } = await priceDay(date, duration);
  return NextResponse.json({ date, durationMins: duration, slots, weather, occupancyPct, openHour, closeHour });
}
