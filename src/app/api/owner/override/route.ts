import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { invalidatePricing } from "@/lib/pricing";

// POST /api/owner/override
//   { date, startMin, price: number|null, note? }
//   price = number → pin that slot's price (dynamic formula bypassed)
//   price = null   → remove the override, back to dynamic pricing
export async function POST(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const date: string | undefined = body?.date;
  const startMin: number | undefined = body?.startMin;
  const price: number | null | undefined = body?.price;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof startMin !== "number" || startMin < 0 || startMin > 24 * 60) {
    return NextResponse.json({ error: "date and startMin required" }, { status: 400 });
  }

  if (price === null || price === undefined || price <= 0) {
    await db.slotOverride.deleteMany({ where: { date, startMin } });
  } else {
    await db.slotOverride.upsert({
      where: { date_startMin: { date, startMin } },
      create: { date, startMin, price: Math.round(price), note: body?.note ?? null },
      update: { price: Math.round(price), note: body?.note ?? null },
    });
  }

  invalidatePricing(date);
  return NextResponse.json({ ok: true });
}

// GET /api/owner/override?date=YYYY-MM-DD → overrides for a date
export async function GET(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const date = req.nextUrl.searchParams.get("date");
  if (!date) return NextResponse.json({ error: "date required" }, { status: 400 });
  const overrides = await db.slotOverride.findMany({ where: { date } });
  return NextResponse.json({ overrides });
}
