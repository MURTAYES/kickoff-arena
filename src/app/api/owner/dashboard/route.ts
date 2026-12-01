import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { ensureSeeded, purgeExpiredHolds } from "@/lib/seed";
import { computeFinance } from "@/lib/finance";
import { dhakaNow, rangeBounds } from "@/lib/tz";

// GET /api/owner/dashboard?range=month|quarter|fy
export async function GET(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureSeeded();
  await purgeExpiredHolds();

  const rangeParam = req.nextUrl.searchParams.get("range") ?? "month";
  const range = ["month", "quarter", "fy"].includes(rangeParam) ? rangeParam : "month";
  const now = dhakaNow();
  const { start, end, label } = rangeBounds(range as "month" | "quarter" | "fy", now.date);
  const metrics = await computeFinance(start, end, label);

  const [recentBookings, pendingCollects, settings, canteenAgg, insightRows] = await Promise.all([
    db.booking.findMany({
      where: { status: { in: ["CONFIRMED", "CANCELLED"] } },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { slots: { orderBy: { startMin: "asc" } } },
    }),
    db.booking.findMany({
      where: { status: "CONFIRMED", pendingBalance: { gt: 0 } },
      orderBy: { date: "asc" },
      include: { slots: { orderBy: { startMin: "asc" } } },
    }),
    db.settings.findUnique({ where: { id: "main" } }),
    db.canteenSale.aggregate({
      where: { date: { gte: start, lte: end } },
      _sum: { total: true, cost: true, profit: true },
      _count: true,
    }),
    db.booking.findMany({
      where: { date: { gte: start, lte: end }, status: "CONFIRMED" },
      select: { date: true, amountPaid: true, paymentMethod: true, slots: { select: { startMin: true } } },
    }),
  ]);

  // ---- demand insights for the new charts -------------------------------
  // byHour: every confirmed slot bucketed by its kick-off hour — the owner
  // sees exactly which hours sell. Revenue is split evenly across a
  // booking's slots so multi-slot bookings don't dump on the first hour.
  const HOUR_OPEN = 6, HOUR_CLOSE = 23;
  const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? " PM" : " AM"}`;
  const byHour = Array.from({ length: HOUR_CLOSE - HOUR_OPEN + 1 }, (_, i) => {
    const h = HOUR_OPEN + i;
    return { hour: h, label: hourLabel(h), count: 0, revenue: 0 };
  });
  const bumpHour = (startMin: number, share: number) => {
    const h = Math.floor(startMin / 60);
    const row = byHour.find((r) => r.hour === h);
    if (row) { row.count += 1; row.revenue += share; }
  };
  const dowMap = new Map<number, { count: number; revenue: number }>();
  const methodMap = new Map<string, { count: number; revenue: number }>();
  for (const b of insightRows) {
    const share = b.slots.length > 0 ? b.amountPaid / b.slots.length : 0;
    for (const s of b.slots) bumpHour(s.startMin, share);
    const [y, mm, dd] = b.date.split("-").map(Number);
    const dow = new Date(Date.UTC(y, mm - 1, dd)).getUTCDay(); // 0 = Sun
    const dw = dowMap.get(dow) ?? { count: 0, revenue: 0 };
    dw.count += 1; dw.revenue += b.amountPaid;
    dowMap.set(dow, dw);
    const pm = b.paymentMethod || "OTHER";
    const mr = methodMap.get(pm) ?? { count: 0, revenue: 0 };
    mr.count += 1; mr.revenue += b.amountPaid;
    methodMap.set(pm, mr);
  }
  // Monday-first weekday order like a fixture list
  const DOWS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;
  const byWeekday = DOWS.map(([dow, label]) => ({
    dow: label,
    count: dowMap.get(dow)?.count ?? 0,
    revenue: Math.round(dowMap.get(dow)?.revenue ?? 0),
  }));
  const byMethod = [...methodMap.entries()]
    .map(([name, v]) => ({ name, count: v.count, revenue: Math.round(v.revenue) }))
    .sort((a, b) => b.revenue - a.revenue);
  // raw booking values — feeds the histogram on the dashboard
  const amounts = insightRows.map((b) => Math.round(b.amountPaid));

  const canteen = {
    revenue: Math.round(canteenAgg._sum.total ?? 0),
    cost: Math.round(canteenAgg._sum.cost ?? 0),
    profit: Math.round(canteenAgg._sum.profit ?? 0),
    salesCount: canteenAgg._count ?? 0,
    marginPct: (canteenAgg._sum.total ?? 0) > 0 ? Math.round((((canteenAgg._sum.profit ?? 0) / (canteenAgg._sum.total ?? 1)) * 100)) : 0,
  };

  return NextResponse.json({
    metrics,
    recentBookings: recentBookings.map((b) => ({
      id: b.id, ref: b.ref, date: b.date, guestName: b.guestName, status: b.status,
      channel: b.channel, amountPaid: b.amountPaid, pendingBalance: b.pendingBalance,
      paymentMethod: b.paymentMethod, advanceOnly: b.advanceOnly,
      slots: b.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins })),
    })),
    pendingCollects: pendingCollects.map((b) => ({
      id: b.id, ref: b.ref, date: b.date, guestName: b.guestName, guestPhone: b.guestPhone,
      pendingBalance: b.pendingBalance,
      slots: b.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins })),
    })),
    gatewayFeePct: settings?.gatewayFeePct ?? 2,
    taxPct: settings?.taxPct ?? 15,
    canteen,
    insights: { byHour, byWeekday, byMethod, amounts },
  });
}
