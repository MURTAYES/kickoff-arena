import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { computeFinance } from "@/lib/finance";
import { dhakaNow, rangeBounds } from "@/lib/tz";

// GET /api/owner/pack?start=&end= — JSON data for the printable CA accounting pack
export async function GET(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const now = dhakaNow();
  let start = sp.get("start");
  let end = sp.get("end");
  if (!start || !end) {
    const rangeParam = sp.get("range") ?? "month";
    const range = ["month", "quarter", "fy"].includes(rangeParam) ? rangeParam : "month";
    ({ start, end } = rangeBounds(range as "month" | "quarter" | "fy", now.date));
  }
  const settings = await db.settings.findUnique({ where: { id: "main" } });
  const metrics = await computeFinance(start, end, `${start} → ${end}`);
  const [expenses, bookings] = await Promise.all([
    db.expense.findMany({ where: { date: { gte: start, lte: end } }, orderBy: { date: "asc" } }),
    db.booking.findMany({
      where: { date: { gte: start, lte: end }, status: "CONFIRMED" },
      orderBy: { date: "asc" },
      include: { slots: { orderBy: { startMin: "asc" } } },
    }),
  ]);
  return NextResponse.json({
    turfName: settings?.turfName,
    location: settings?.location,
    gatewayFeePct: settings?.gatewayFeePct ?? 2,
    taxPct: settings?.taxPct ?? 15,
    start, end, metrics,
    expenses,
    bookings: bookings.map((b) => ({
      ref: b.ref, date: b.date, guestName: b.guestName, guestPhone: b.guestPhone,
      totalQuoted: b.totalQuoted, amountPaid: b.amountPaid, pendingBalance: b.pendingBalance,
      paymentMethod: b.paymentMethod, channel: b.channel, advanceOnly: b.advanceOnly,
      slots: b.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins })),
    })),
    generatedAt: new Date().toISOString(),
  });
}
