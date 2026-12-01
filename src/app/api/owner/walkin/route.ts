import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { PAYMENT_METHODS_ALL } from "@/lib/state";
import { priceSpecific, activeIntervals, overlaps } from "@/lib/pricing";
import { invalidatePricing } from "@/lib/pricing";
import { dayOfWeek } from "@/lib/tz";
import crypto from "crypto";

// POST { date, startMins[], durationMins, guestName, guestPhone, paymentMethod: CASH|POS|UPI|CARD, amountPaid? }
// Manual walk-in entry (phone / walk-in customer, cash or POS collection).
export async function POST(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const date: string | undefined = body?.date;
  const startMins: number[] | undefined = Array.isArray(body?.startMins) ? body.startMins : undefined;
  const durationMins: number = body?.durationMins;
  const guestName: string = (body?.guestName ?? "").trim();
  const guestPhone: string = (body?.guestPhone ?? "").trim();
  const paymentMethod: string = body?.paymentMethod;
  const amountPaid: number | undefined = body?.amountPaid;

  if (!date || !startMins?.length || (durationMins !== 60 && durationMins !== 90) || !guestName || !((PAYMENT_METHODS_ALL as readonly string[]).includes(paymentMethod))) {
    return NextResponse.json({ error: "Missing or invalid walk-in details" }, { status: 400 });
  }
  startMins.sort((a, b) => a - b);
  for (let i = 1; i < startMins.length; i++) {
    if (startMins[i] - startMins[i - 1] !== durationMins) {
      return NextResponse.json({ error: "Slots must be consecutive" }, { status: 400 });
    }
  }

  const priced = await priceSpecific(date, startMins, durationMins);
  const total = priced.reduce((a, p) => a + p.price, 0);
  const paid = amountPaid === undefined || amountPaid === null || amountPaid < 0 ? total : Math.min(Math.round(amountPaid), total);

  try {
    const booking = await db.$transaction(async (tx) => {
      const intervals = await activeIntervals(date);
      for (const sm of startMins) {
        if (intervals.find((iv) => overlaps(sm, durationMins, iv))) throw new Error("Slot already occupied");
      }
      const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      const ref = "KA-" + Array.from({ length: 6 }, () => chars[crypto.randomInt(chars.length)]).join("");
      return tx.booking.create({
        data: {
          ref,
          date,
          guestName,
          guestPhone,
          totalQuoted: total,
          amountPaid: paid,
          pendingBalance: total - paid,
          paymentMethod,
          channel: paymentMethod === "CASH" || paymentMethod === "POS" ? "WALKIN" : "ONLINE",
          status: "CONFIRMED",
          advanceOnly: paid < total,
          confirmedAt: new Date(),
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
      });
    });
    invalidatePricing(date);
    return NextResponse.json({ ok: true, ref: booking.ref, totalQuoted: booking.totalQuoted, amountPaid: booking.amountPaid, pendingBalance: booking.pendingBalance });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Slot unavailable" }, { status: 409 });
  }
}
