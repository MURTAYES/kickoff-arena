import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { ONLINE_PAYMENT_METHODS } from "@/lib/state";
import { invalidatePricing } from "@/lib/pricing";

// POST { bookingId, guestName, guestPhone, guestEmail?, paymentMethod, mode: "full"|"advance" }
// Simulated payment gateway: on "webhook success" the booking transitions
// PENDING → CONFIRMED inside a transaction (PRD §7.2).
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "checkout", 12, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const bookingId: string | undefined = body?.bookingId;
  const guestName: string = (body?.guestName ?? "").trim();
  const guestPhone: string = (body?.guestPhone ?? "").trim();
  const guestEmail: string | null = (body?.guestEmail ?? "").trim() || null;
  const paymentMethod: string = body?.paymentMethod; // BKASH | NAGAD | ROCKET | CARD
  const mode: string = body?.mode; // full | advance

  if (!bookingId || !guestName || !guestPhone || !((ONLINE_PAYMENT_METHODS as readonly string[]).includes(paymentMethod)) || !["full", "advance"].includes(mode)) {
    return NextResponse.json({ error: "Missing or invalid checkout details" }, { status: 400 });
  }
  if (!/^[+\d][\d\s-]{7,15}$/.test(guestPhone)) {
    return NextResponse.json({ error: "Please enter a valid mobile number" }, { status: 400 });
  }

  const settings = await db.settings.findUnique({ where: { id: "main" } });
  if (!settings) return NextResponse.json({ error: "Turf not configured" }, { status: 500 });

  const booking = await db.booking.findUnique({ where: { id: bookingId }, include: { slots: true } });
  if (!booking || booking.status !== "PENDING") {
    return NextResponse.json({ error: "Reservation not found or already processed" }, { status: 404 });
  }
  if (booking.expiresAt && booking.expiresAt.getTime() < Date.now()) {
    await db.booking.delete({ where: { id: booking.id } }).catch(() => {});
    return NextResponse.json({ error: "Reservation expired — slots released. Please select again." }, { status: 410 });
  }

  const advanceOnly = mode === "advance" && settings.advanceEnabled;
  const amountPaid = advanceOnly ? Math.round((booking.totalQuoted * settings.advancePercent) / 100 / 10) * 10 : booking.totalQuoted;
  const pendingBalance = booking.totalQuoted - amountPaid;

  const confirmed = await db.$transaction(async (tx) => {
    const updated = await tx.booking.update({
      where: { id: booking.id, status: "PENDING" },
      data: {
        guestName,
        guestPhone,
        guestEmail,
        paymentMethod,
        status: "CONFIRMED",
        advanceOnly,
        amountPaid,
        pendingBalance,
        confirmedAt: new Date(),
      },
      include: { slots: true },
    });
    return updated;
  });

  invalidatePricing(confirmed.date);
  return NextResponse.json({
    ref: confirmed.ref,
    date: confirmed.date,
    guestName: confirmed.guestName,
    guestPhone: confirmed.guestPhone,
    totalQuoted: confirmed.totalQuoted,
    amountPaid: confirmed.amountPaid,
    pendingBalance: confirmed.pendingBalance,
    paymentMethod: confirmed.paymentMethod,
    advanceOnly: confirmed.advanceOnly,
    slots: confirmed.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins, price: s.price })),
    receiptSent: true, // simulated SMS/WhatsApp receipt (MVP guardrail: no provider keys)
  });
}
