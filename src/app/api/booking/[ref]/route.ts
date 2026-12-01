import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

// GET /api/booking/KA-XXXXXX — booking pass (public, ref acts as the secret)
export async function GET(req: NextRequest, ctx: { params: Promise<{ ref: string }> }) {
  const limited = rateLimit(req, "pass", 30, 60_000);
  if (limited) return limited;
  const { ref } = await ctx.params;
  const booking = await db.booking.findUnique({
    where: { ref: ref.toUpperCase() },
    include: { slots: true },
  });
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  return NextResponse.json({
    ref: booking.ref,
    date: booking.date,
    guestName: booking.guestName,
    guestPhone: booking.guestPhone.length > 4 ? `••••${booking.guestPhone.slice(-4)}` : booking.guestPhone,
    status: booking.status,
    totalQuoted: booking.totalQuoted,
    amountPaid: booking.amountPaid,
    pendingBalance: booking.pendingBalance,
    paymentMethod: booking.paymentMethod,
    channel: booking.channel,
    advanceOnly: booking.advanceOnly,
    slots: booking.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins, price: s.price })),
    createdAt: booking.createdAt,
  });
}
