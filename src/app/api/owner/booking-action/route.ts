import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { invalidatePricing } from "@/lib/pricing";

// POST { action: "collect" | "cancel" | "block" | "unblock", bookingId?, date?, startMins?, durationMins?, refundNote? }
export async function POST(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const action: string = body?.action;

  if (action === "collect") {
    const b = await db.booking.findUnique({ where: { id: body?.bookingId }, include: { slots: true } });
    if (!b || b.status !== "CONFIRMED") return NextResponse.json({ error: "Booking not active" }, { status: 404 });
    const updated = await db.booking.update({
      where: { id: b.id },
      data: { amountPaid: b.totalQuoted, pendingBalance: 0, advanceOnly: false },
    });
    return NextResponse.json({ ok: true, booking: updated });
  }

  if (action === "cancel") {
    const b = await db.booking.findUnique({ where: { id: body?.bookingId }, include: { slots: true } });
    if (!b || !["CONFIRMED", "PENDING"].includes(b.status)) return NextResponse.json({ error: "Booking not active" }, { status: 404 });
    const summary = b.slots.map((s) => `${Math.floor(s.startMin / 60)}:${String(s.startMin % 60).padStart(2, "0")}(${s.durationMins}m)`).join(" + ");
    const updated = await db.$transaction(async (tx) => {
      const u = await tx.booking.update({
        where: { id: b.id },
        data: { status: "CANCELLED", refundNote: (body?.refundNote ?? "Refund initiated from Owner Portal"), slotsSummary: summary },
      });
      await tx.bookingSlot.deleteMany({ where: { bookingId: b.id } });
      return u;
    });
    invalidatePricing(b.date);
    return NextResponse.json({ ok: true, booking: { ref: updated.ref, status: updated.status } });
  }

  if (action === "block") {
    const date: string | undefined = body?.date;
    const startMins: number[] | undefined = Array.isArray(body?.startMins) ? body.startMins : undefined;
    const durationMins: number = body?.durationMins ?? 60;
    const note: string = (body?.note ?? "Maintenance blocked").trim();
    if (!date || !startMins?.length) return NextResponse.json({ error: "date and startMins required" }, { status: 400 });
    try {
      const booking = await db.$transaction(async (tx) => {
        const rows = await tx.booking.findMany({
          where: { date, status: { in: ["PENDING", "CONFIRMED", "MAINTENANCE"] } },
          select: { slots: { select: { startMin: true, durationMins: true } } },
        });
        for (const sm of startMins) {
          for (const b of rows) for (const s of b.slots) {
            if (sm < s.startMin + s.durationMins && s.startMin < sm + durationMins) throw new Error("Slot has an active booking — cancel it first");
          }
        }
        const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        const ref = "KA-M" + Array.from({ length: 5 }, () => chars[crypto.randomInt(chars.length)]).join("");
        return tx.booking.create({
          data: {
            ref,
            date,
            guestName: note,
            guestPhone: "",
            totalQuoted: 0,
            status: "MAINTENANCE",
            channel: "MAINTENANCE",
            slots: { create: startMins.map((sm) => ({ date, startMin: sm, durationMins, basePrice: 0, price: 0 })) },
          },
        });
      });
      invalidatePricing(date);
      return NextResponse.json({ ok: true, ref: booking.ref });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Cannot block" }, { status: 409 });
    }
  }

  if (action === "unblock") {
    const b = await db.booking.findUnique({ where: { id: body?.bookingId } });
    if (!b || b.status !== "MAINTENANCE") return NextResponse.json({ error: "Block not found" }, { status: 404 });
    await db.booking.delete({ where: { id: b.id } });
    invalidatePricing(b.date);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
