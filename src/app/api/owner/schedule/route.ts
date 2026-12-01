import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { ensureSeeded, purgeExpiredHolds } from "@/lib/seed";
import { priceDay, overlaps } from "@/lib/pricing";
import { cellStatusOf, type CellStatus } from "@/lib/state";

// GET /api/owner/schedule?date=YYYY-MM-DD
// Master schedule: color-coded grid + booking drill-down data.
export async function GET(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureSeeded();
  await purgeExpiredHolds();

  const date = req.nextUrl.searchParams.get("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  const bookings = await db.booking.findMany({
    where: { date, status: { in: ["PENDING", "CONFIRMED", "MAINTENANCE"] } },
    include: { slots: { orderBy: { startMin: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  const { slots: priced } = await priceDay(date, 60);
  const openHour = priced.length ? Math.floor(priced[0].startMin / 60) : 6;
  const overrides = await db.slotOverride.findMany({ where: { date } });
  const overrideMap = new Map(overrides.map((o) => [o.startMin, o.price]));

  type Cell = {
    startMin: number;
    label: string;
    status: CellStatus;
    bookingId?: string;
    ref?: string;
    guestName?: string;
    price?: number;
    pinned?: boolean;
  };
  const grid: Cell[] = priced.map((p) => {
    const b = bookings.find((bk) => bk.slots.some((s) => overlaps(p.startMin, 60, { startMin: s.startMin, durationMins: s.durationMins, kind: "booked" })));
    const isPast = p.status === "past";
    const pinnedPrice = overrideMap.get(p.startMin);
    const cell: Cell = { startMin: p.startMin, label: p.label, status: isPast ? "past" : "open", price: pinnedPrice ?? p.price, pinned: pinnedPrice !== undefined };
    if (b) {
      cell.bookingId = b.id;
      cell.ref = b.ref;
      cell.guestName = b.guestName;
      // the ONE Booking→CellStatus translation (mirrored client-side via the
      // same helper for the legend counts — lib/state.ts)
      cell.status = cellStatusOf(b);
    } else if (!isPast) {
      cell.price = pinnedPrice ?? p.price; // suggested dynamic price (or admin pin) for walk-ins
    }
    return cell;
  });

  return NextResponse.json({
    date,
    openHour,
    closeHour: 23,
    grid,
    bookings: bookings.map((b) => ({
      id: b.id,
      ref: b.ref,
      date: b.date,
      status: b.status,
      channel: b.channel,
      guestName: b.guestName,
      guestPhone: b.guestPhone,
      guestEmail: b.guestEmail,
      totalQuoted: b.totalQuoted,
      amountPaid: b.amountPaid,
      pendingBalance: b.pendingBalance,
      paymentMethod: b.paymentMethod,
      advanceOnly: b.advanceOnly,
      createdAt: b.createdAt,
      confirmedAt: b.confirmedAt,
      slots: b.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins, price: s.price })),
      multipliers: b.multipliers ? JSON.parse(b.multipliers) : null,
    })),
  });
}
