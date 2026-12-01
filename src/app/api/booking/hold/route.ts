import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { ensureSeeded, purgeExpiredHolds } from "@/lib/seed";
import { priceSpecific, activeIntervals, overlaps } from "@/lib/pricing";
import { invalidatePricing } from "@/lib/pricing";
import { dhakaNow, slotEpoch, dayOfWeek } from "@/lib/tz";
import crypto from "crypto";

const HOLD_MINUTES = 7;

function refGen(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return "KA-" + Array.from({ length: 6 }, () => chars[crypto.randomInt(chars.length)]).join("");
}

// POST { date, startMins: number[], durationMins: 60|90 }
// Places a 7-minute temporary lock (atomic: conflict check + insert in one
// transaction; SQLite single-writer + unique(date,startMin) guard races).
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "hold", 12, 60_000);
  if (limited) return limited;
  await ensureSeeded();
  await purgeExpiredHolds();
  const body = await req.json().catch(() => null);
  const date: string | undefined = body?.date;
  const startMins: number[] | undefined = Array.isArray(body?.startMins) ? body.startMins : undefined;
  const durationMins: number = body?.durationMins;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !startMins?.length || (durationMins !== 60 && durationMins !== 90)) {
    return NextResponse.json({ error: "Invalid selection" }, { status: 400 });
  }
  startMins.sort((a, b) => a - b);

  const now = dhakaNow();
  const settings = await db.settings.findUnique({ where: { id: "main" } });
  const cfg = await db.slotConfig.findFirst({ where: { dayOfWeek: dayOfWeek(date) } });
  if (!settings || !cfg) return NextResponse.json({ error: "Turf not configured" }, { status: 500 });

  // must be consecutive slots within operating hours & not in the past
  for (const sm of startMins) {
    if (sm < cfg.openHour * 60 || sm + durationMins > cfg.closeHour * 60) {
      return NextResponse.json({ error: "Slot outside operating hours" }, { status: 400 });
    }
    if (slotEpoch(date, Math.floor(sm / 60)) + (sm % 60) * 60_000 <= Date.now()) {
      return NextResponse.json({ error: "Slot already started" }, { status: 400 });
    }
  }
  for (let i = 1; i < startMins.length; i++) {
    if (startMins[i] - startMins[i - 1] !== durationMins) {
      return NextResponse.json({ error: "Slots must be consecutive" }, { status: 400 });
    }
  }

  const priced = await priceSpecific(date, startMins, durationMins);
  const total = priced.reduce((a, p) => a + p.price, 0);

  try {
    const booking = await db.$transaction(async (tx) => {
      const intervals = await activeIntervals(date);
      for (const sm of startMins) {
        const clash = intervals.find((iv) => overlaps(sm, durationMins, iv));
        if (clash) {
          throw new Error(
            clash.kind === "blocked" ? "Slot is blocked for maintenance" : clash.kind === "held" ? "Slot is temporarily held by another player" : "Slot was just booked"
          );
        }
      }
      let ref = refGen();
      for (let i = 0; i < 5; i++) {
        const dup = await tx.booking.findUnique({ where: { ref } });
        if (!dup) break;
        ref = refGen();
      }
      return tx.booking.create({
        data: {
          ref,
          date,
          guestName: "(holding…)",
          guestPhone: "",
          totalQuoted: total,
          amountPaid: 0,
          pendingBalance: total,
          status: "PENDING",
          channel: "ONLINE",
          expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
          multipliers: JSON.stringify(startMins.map((sm) => ({ startMin: sm, ...priced.find((p) => p.startMin === sm)!.multipliers }))),
          slots: {
            create: startMins.map((sm) => ({
              date,
              startMin: sm,
              durationMins,
              basePrice: priced.find((p) => p.startMin === sm)!.basePrice,
              price: priced.find((p) => p.startMin === sm)!.price,
            })),
          },
        },
        include: { slots: true },
      });
    });

    invalidatePricing(date);
    return NextResponse.json({
      bookingId: booking.id,
      ref: booking.ref,
      totalQuoted: booking.totalQuoted,
      expiresAt: booking.expiresAt,
      holdMinutes: HOLD_MINUTES,
      slots: booking.slots.map((s) => ({ startMin: s.startMin, durationMins: s.durationMins, price: s.price })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Slot unavailable";
    return NextResponse.json({ error: msg }, { status: 409 });
  }
}
