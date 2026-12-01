import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerSessionFromRequest } from "@/lib/auth";

// PATCH /api/owner/recurring/[id]  { active }  |  DELETE
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const b = await req.json().catch(() => null);
  const t = await db.recurringTemplate.update({ where: { id }, data: { active: !!b?.active } });
  return NextResponse.json({ ok: true, template: t });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getOwnerSessionFromRequest(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  await db.recurringTemplate.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
