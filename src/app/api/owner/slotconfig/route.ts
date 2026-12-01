import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { invalidatePricing } from "@/lib/pricing";

// GET  /api/owner/slotconfig  → per-weekday operating hours & base pricing
// PUT  /api/owner/slotconfig  → body { rows: [{ dayOfWeek, openHour, closeHour, basePrice, floorPrice, ceilingPrice, slotMins }] }
// Also updates the global floor/ceiling in Settings so the guest calendar
// immediately reflects the new band.

export async function GET(req: NextRequest ){
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [configs, settings] = await Promise.all([
    db.slotConfig.findMany({ orderBy: { dayOfWeek: "asc" } }),
    db.settings.findUnique({ where: { id: "main" } }),
  ]);
  return NextResponse.json({ configs, settings });
}

export async function PUT(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const rows: Array<{
    dayOfWeek: number; openHour: number; closeHour: number;
    basePrice: number; floorPrice: number; ceilingPrice: number; slotMins?: number;
  }> = body?.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "rows required" }, { status: 400 });
  }
  for (const r of rows) {
    if (
      typeof r.dayOfWeek !== "number" || r.dayOfWeek < 0 || r.dayOfWeek > 6 ||
      !(r.openHour >= 0 && r.openHour <= 23) || !(r.closeHour >= 1 && r.closeHour <= 24) ||
      r.openHour >= r.closeHour || !(r.basePrice > 0) || !(r.floorPrice > 0) || !(r.ceilingPrice >= r.basePrice)
    ) {
      return NextResponse.json({ error: `Invalid config for day ${r.dayOfWeek}` }, { status: 400 });
    }
  }

  for (const r of rows) {
    await db.slotConfig.upsert({
      where: { dayOfWeek: r.dayOfWeek },
      create: {
        dayOfWeek: r.dayOfWeek, openHour: r.openHour, closeHour: r.closeHour,
        basePrice: Math.round(r.basePrice), floorPrice: Math.round(r.floorPrice),
        ceilingPrice: Math.round(r.ceilingPrice), slotMins: r.slotMins ?? 60,
      },
      update: {
        openHour: r.openHour, closeHour: r.closeHour,
        basePrice: Math.round(r.basePrice), floorPrice: Math.round(r.floorPrice),
        ceilingPrice: Math.round(r.ceilingPrice), slotMins: r.slotMins ?? 60,
      },
    });
  }

  // keep the global band in sync (uses Monday row as reference)
  const ref = rows.find((x) => x.dayOfWeek === 1) ?? rows[0];
  await db.settings.update({
    where: { id: "main" },
    data: { floorPrice: Math.round(ref.floorPrice), ceilingPrice: Math.round(ref.ceilingPrice), openHour: ref.openHour, closeHour: ref.closeHour },
  }).catch(() => {});

  invalidatePricing(); // clear the whole pricing cache
  return NextResponse.json({ ok: true });
}
