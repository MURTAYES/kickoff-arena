import { NextRequest, NextResponse } from "next/server";
import { getOwnerSessionFromRequest } from "@/lib/auth";
import { buildAccountingPackCsv } from "@/lib/finance";
import { dhakaNow, rangeBounds } from "@/lib/tz";

// GET /api/owner/export?range=month|quarter|fy&start=&end=
// One-click CA export: standardized CSV accounting pack.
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
  const csv = await buildAccountingPackCsv(start, end);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="KickOff-Arena-Accounting-Pack-${start}-to-${end}.csv"`,
    },
  });
}
