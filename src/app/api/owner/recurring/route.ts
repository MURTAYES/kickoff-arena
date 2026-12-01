import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { applyRecurringTemplates } from "@/lib/seed";

// GET /api/owner/recurring  |  POST create  |  (apply-on-1st is automatic)
export async function GET(req: NextRequest ){
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const templates = await db.recurringTemplate.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ templates });
}

export async function POST(req: NextRequest) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const title: string = (b?.title ?? "").trim();
  const category: string | undefined = b?.category;
  const amount = Number(b?.amount);
  const paymentMode: string = b?.paymentMode;
  const assetClass: string | null = (b?.assetClass ?? "").trim() || null;
  const usefulLife = b?.usefulLife ? Number(b.usefulLife) : null;
  if (!title || !["RUNNING", "MANAGING", "UPGRADE"].includes(category!) || !Number.isFinite(amount) || amount <= 0 || !["BANK", "CASH", "CARD"].includes(paymentMode)) {
    return NextResponse.json({ error: "Missing or invalid template fields" }, { status: 400 });
  }
  const t = await db.recurringTemplate.create({
    data: {
      title,
      category: category!,
      amount: Math.round(amount * 100) / 100,
      vendorName: (b?.vendorName ?? "").trim() || null,
      vendorTaxId: (b?.vendorTaxId ?? "").trim() || null,
      paymentMode,
      assetClass,
      usefulLife,
      active: true,
    },
  });
  // apply immediately if the current month hasn't been populated yet
  await applyRecurringTemplates();
  return NextResponse.json({ ok: true, template: t });
}
