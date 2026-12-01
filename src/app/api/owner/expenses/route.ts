import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { EXPENSE_CATEGORIES } from "@/lib/state";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

// GET /api/owner/expenses?category=&month=YYYY-MM  |  POST create
export async function GET(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureSeeded();
  const sp = req.nextUrl.searchParams;
  const category = sp.get("category");
  const month = sp.get("month"); // YYYY-MM
  const where: Record<string, unknown> = {};
  if (category && ["RUNNING", "MANAGING", "UPGRADE"].includes(category)) where.category = category;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    where.date = { gte: `${month}-01`, lte: `${month}-31` };
  }
  const expenses = await db.expense.findMany({ where, orderBy: [{ date: "desc" }, { createdAt: "desc" }] });
  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const date: string | undefined = b?.date;
  const category: string | undefined = b?.category;
  const title: string = (b?.title ?? "").trim();
  const amount = Number(b?.amount);
  const taxAmount = b?.taxAmount !== undefined && b?.taxAmount !== "" ? Number(b.taxAmount) : Math.round(amount * 0.15 * 100) / 100;
  const paymentMode: string = b?.paymentMode;
  const assetClass: string | null = (b?.assetClass ?? "").trim() || null;
  const usefulLife = b?.usefulLife ? Number(b.usefulLife) : null;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || !((EXPENSE_CATEGORIES as readonly string[]).includes(category)) || !title || !Number.isFinite(amount) || amount <= 0 || !["BANK", "CASH", "CARD"].includes(paymentMode)) {
    return NextResponse.json({ error: "Missing or invalid expense fields" }, { status: 400 });
  }
  if (category === "UPGRADE" && (!assetClass || !usefulLife || usefulLife < 1)) {
    return NextResponse.json({ error: "Upgrade (CapEx) needs an asset class and useful life for depreciation" }, { status: 400 });
  }
  if ((b?.receiptData ?? "").length > 2_600_000) {
    return NextResponse.json({ error: "Receipt too large (max ~2MB)" }, { status: 400 });
  }

  const expense = await db.expense.create({
    data: {
      date,
      category,
      title,
      notes: (b?.notes ?? "").trim() || null,
      amount: Math.round(amount * 100) / 100,
      taxAmount: Number.isFinite(taxAmount) ? Math.max(0, Math.round(taxAmount * 100) / 100) : 0,
      vendorName: (b?.vendorName ?? "").trim() || null,
      vendorTaxId: (b?.vendorTaxId ?? "").trim() || null,
      paymentMode,
      assetClass,
      usefulLife,
      annualDep: usefulLife ? Math.round((amount / usefulLife) * 100) / 100 : null,
      receiptName: (b?.receiptName ?? "").trim() || null,
      receiptData: b?.receiptData || null,
    },
  });
  return NextResponse.json({ ok: true, expense });
}
