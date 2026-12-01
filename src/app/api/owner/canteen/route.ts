import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { dhakaNow, addDays } from "@/lib/tz";
import { VENUE_PAYMENT_METHODS } from "@/lib/state";
import crypto from "crypto";

// GET  /api/owner/canteen           → items + today's + 30-day profit summary
// POST /api/owner/canteen           → actions:
//   { action: "addItem", name, category, emoji, costPrice, salePrice, stock }
//   { action: "updateItem", id, ...fields }
//   { action: "deleteItem", id }
//   { action: "sell", lines: [{ itemId, qty }], paymentMethod }
//   { action: "restock", id, delta }

function refGen(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return "FC-" + Array.from({ length: 6 }, () => chars[crypto.randomInt(chars.length)]).join("");
}

export async function GET(req: NextRequest ){
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = dhakaNow();
  const today = now.date;
  const since30 = addDays(today, -29);

  const [items, sales30, todaySales] = await Promise.all([
    db.canteenItem.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.canteenSale.findMany({
      where: { date: { gte: since30, lte: today } },
      include: { lines: true },
      orderBy: { createdAt: "desc" },
    }),
    db.canteenSale.findMany({ where: { date: today }, include: { lines: true } }),
  ]);

  const agg = (rows: typeof sales30) => {
    let total = 0, cost = 0, count = 0;
    const perItem = new Map<string, { name: string; qty: number; revenue: number; profit: number }>();
    const perDay = new Map<string, { revenue: number; profit: number }>();
    for (const s of rows) {
      total += s.total; cost += s.cost; count++;
      const d = perDay.get(s.date) ?? { revenue: 0, profit: 0 };
      d.revenue += s.total; d.profit += s.profit;
      perDay.set(s.date, d);
      for (const l of s.lines) {
        const e = perItem.get(l.itemId) ?? { name: l.name, qty: 0, revenue: 0, profit: 0 };
        e.qty += l.qty; e.revenue += l.salePrice * l.qty; e.profit += (l.salePrice - l.costPrice) * l.qty;
        perItem.set(l.itemId, e);
      }
    }
    return {
      total: Math.round(total), cost: Math.round(cost), profit: Math.round(total - cost), count,
      marginPct: total > 0 ? Math.round(((total - cost) / total) * 100) : 0,
      topItems: [...perItem.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
      daily: [...perDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({ date, revenue: Math.round(v.revenue), profit: Math.round(v.profit) })),
    };
  };

  return NextResponse.json({
    items,
    today: agg(todaySales),
    last30: agg(sales30),
  });
}

export async function POST(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const action: string = body?.action;
  const now = dhakaNow();

  if (action === "addItem") {
    const name: string = (body?.name ?? "").trim();
    const category: string = body?.category;
    const costPrice = Number(body?.costPrice);
    const salePrice = Number(body?.salePrice);
    if (!name || !["DRINK", "FOOD", "MERCH"].includes(category) || !(salePrice > 0) || !(costPrice >= 0)) {
      return NextResponse.json({ error: "Invalid item details" }, { status: 400 });
    }
    const item = await db.canteenItem.create({
      data: { name, category, emoji: body?.emoji || (category === "DRINK" ? "🥤" : category === "FOOD" ? "🍽️" : "🛍️"), costPrice, salePrice, stock: body?.stock === undefined || body.stock === null || Number(body.stock) < 0 ? -1 : Math.round(Number(body.stock)) },
    });
    return NextResponse.json({ ok: true, item });
  }

  if (action === "updateItem") {
    const id: string = body?.id;
    const existing = await db.canteenItem.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Item not found" }, { status: 404 });
    const item = await db.canteenItem.update({
      where: { id },
      data: {
        name: body?.name !== undefined ? String(body.name).trim() : existing.name,
        category: body?.category ?? existing.category,
        emoji: body?.emoji ?? existing.emoji,
        costPrice: body?.costPrice !== undefined ? Number(body.costPrice) : existing.costPrice,
        salePrice: body?.salePrice !== undefined ? Number(body.salePrice) : existing.salePrice,
        stock: body?.stock !== undefined ? (Number(body.stock) < 0 ? -1 : Math.round(Number(body.stock))) : existing.stock,
        active: body?.active !== undefined ? Boolean(body.active) : existing.active,
      },
    });
    return NextResponse.json({ ok: true, item });
  }

  if (action === "deleteItem") {
    const id: string = body?.id;
    // block if the item appears in past sales lines (keep the ledger intact)
    const used = await db.canteenSaleLine.count({ where: { itemId: id } });
    if (used > 0) {
      await db.canteenItem.update({ where: { id }, data: { active: false } });
      return NextResponse.json({ ok: true, archived: true });
    }
    await db.canteenItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }

  if (action === "restock") {
    const id: string = body?.id;
    const delta: number = Math.round(Number(body?.delta) || 0);
    const item = await db.canteenItem.findUnique({ where: { id } });
    if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });
    const next = item.stock < 0 ? -1 : item.stock + delta;
    await db.canteenItem.update({ where: { id }, data: { stock: next < 0 && item.stock >= 0 ? 0 : next } });
    return NextResponse.json({ ok: true });
  }

  if (action === "sell") {
    const linesIn: Array<{ itemId: string; qty: number }> = Array.isArray(body?.lines) ? body.lines : [];
    const paymentMethod: string = (VENUE_PAYMENT_METHODS as readonly string[]).includes(body?.paymentMethod) ? body.paymentMethod : "CASH";
    if (!linesIn.length) return NextResponse.json({ error: "Cart is empty" }, { status: 400 });

    // The whole sell — validation, sale row and stock decrements — runs in ONE
    // transaction, and every decrement is a guarded updateMany (`stock >= qty`)
    // so two concurrent sells can never both pass validation (the old code
    // validated outside the tx and could oversell the last unit).
    try {
      const sale = await db.$transaction(async (tx) => {
        const ids = linesIn.map((l) => l.itemId);
        const items = await tx.canteenItem.findMany({ where: { id: { in: ids } } });
        const byId = new Map(items.map((i) => [i.id, i]));
        const prepared: Array<{ itemId: string; name: string; qty: number; salePrice: number; costPrice: number }> = [];
        for (const l of linesIn) {
          const item = byId.get(l.itemId);
          const qty = Math.round(Number(l.qty));
          if (!item || !item.active || qty <= 0) throw new Error("Invalid cart line");
          if (item.stock >= 0 && item.stock < qty) throw new Error(`Not enough stock for ${item.name} (${item.stock} left)`);
          prepared.push({ itemId: item.id, name: item.name, qty, salePrice: item.salePrice, costPrice: item.costPrice });
        }

        const total = Math.round(prepared.reduce((a, l) => a + l.salePrice * l.qty, 0));
        const cost = Math.round(prepared.reduce((a, l) => a + l.costPrice * l.qty, 0));

        const s = await tx.canteenSale.create({
          data: {
            ref: refGen(),
            date: now.date,
            total, cost, profit: total - cost,
            paymentMethod,
            lines: { create: prepared.map((l) => ({ itemId: l.itemId, name: l.name, qty: l.qty, salePrice: l.salePrice, costPrice: l.costPrice })) },
          },
          include: { lines: true },
        });
        for (const l of prepared) {
          const srcItem = byId.get(l.itemId);
          if (srcItem && srcItem.stock >= 0) {
            const upd = await tx.canteenItem.updateMany({
              where: { id: l.itemId, stock: { gte: l.qty } },
              data: { stock: { decrement: l.qty } },
            });
            if (upd.count !== 1) throw new Error(`Not enough stock for ${l.name}`);
          }
        }
        return s;
      });

      return NextResponse.json({ ok: true, ref: sale.ref, total: sale.total, profit: sale.profit });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sale failed";
      return NextResponse.json({ error: msg }, { status: msg.startsWith("Not enough stock") ? 409 : 400 });
    }
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
