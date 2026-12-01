import { NextRequest, NextResponse } from "next/server";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { applyRecurringTemplates } from "@/lib/seed";

export async function GET(req: NextRequest) {
  const session = await getOwnerSessionFromRequest(req);
  // A session probe is not a protected resource: answer 200 with
  // authenticated:false instead of a scary 401. Logged-out visits land on the
  // login screen silently and the browser console stays clean; the DATA
  // endpoints still 401-guard for real.
  if (!session) return NextResponse.json({ authenticated: false });
  const applied = await applyRecurringTemplates();
  return NextResponse.json({ authenticated: true, email: session.email, templatesApplied: applied });
}
