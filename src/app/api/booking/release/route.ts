import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { invalidatePricing } from "@/lib/pricing";

// POST { bookingId } — release a 7-minute hold (user backed out / timer ended)
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const bookingId: string | undefined = body?.bookingId;
  if (!bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });
  const booking = await db.booking.findUnique({ where: { id: bookingId } });
  if (booking && booking.status === "PENDING") {
    await db.booking.delete({ where: { id: bookingId } });
    invalidatePricing(booking.date);
  }
  return NextResponse.json({ ok: true });
}
