// Business timezone helpers — the turf operates on BST (Asia/Dhaka, UTC+6).
// Bangladesh has no daylight saving, so a fixed +6:00 offset is exact.
// All "today", slot datetimes and lead times are computed on the BST clock.

export const BST_OFFSET_MIN = 360;

/** Current wall-clock parts in BST (Asia/Dhaka) */
export function dhakaNow(): { y: number; m: number; d: number; hour: number; min: number; date: string; epoch: number } {
  const now = new Date(Date.now() + BST_OFFSET_MIN * 60_000);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  return {
    y,
    m,
    d,
    hour: now.getUTCHours(),
    min: now.getUTCMinutes(),
    date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    epoch: Date.now(),
  };
}

/** "YYYY-MM-DD" -> {y, m, d} */
export function parseDate(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

/** Epoch ms (real UTC) of a slot start assumed to be on the BST clock */
export function slotEpoch(date: string, startHour: number): number {
  const { y, m, d } = parseDate(date);
  return Date.UTC(y, m - 1, d, startHour) - BST_OFFSET_MIN * 60_000;
}

/** Day of week (0=Sun..6=Sat) for a BST date string */
export function dayOfWeek(date: string): number {
  const { y, m, d } = parseDate(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const { y, m, d } = parseDate(date);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

export function diffDays(from: string, to: string): number {
  const a = parseDate(from), b = parseDate(to);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

export function fmtHour(h: number): string {
  const suffix = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${suffix}`;
}

export function fmtTimeRange(startHour: number, durationMins: number): string {
  const end = startHour * 60 + durationMins;
  const endH = Math.floor(end / 60);
  const endLabel = `${endH % 12 === 0 ? 12 : endH % 12}${endH >= 12 ? "pm" : "am"}`;
  const startLabel = `${startHour % 12 === 0 ? 12 : startHour % 12}${startHour >= 12 ? "pm" : "am"}`;
  return `${startLabel} – ${endLabel}`;
}

export function fmtDateNice(date: string): string {
  const { y, m, d } = parseDate(date);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Bangladesh fiscal year label for a date: Jul–Jun, e.g. 2026-11 -> "FY 2026-27" */
export function fiscalYearOf(date: string): string {
  const { y, m } = parseDate(date);
  const start = m >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** [start, end] "YYYY-MM-DD" of: month | quarter | fiscal year containing `ref` */
export function rangeBounds(range: "month" | "quarter" | "fy", ref: string): { start: string; end: string; label: string } {
  const { y, m } = parseDate(ref);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (range === "month") {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(last)}`, label: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) };
  }
  if (range === "quarter") {
    const qs = Math.floor((m - 1) / 3) * 3 + 1; // Jan-based quarter
    const qe = qs + 2;
    const last = new Date(Date.UTC(y, qe, 0)).getUTCDate();
    return {
      start: `${y}-${pad(qs)}-01`,
      end: `${y}-${pad(qe)}-${pad(last)}`,
      label: `Q${Math.floor((m - 1) / 3) + 1} ${y}`,
    };
  }
  // Bangladesh FY: Jul 1 -> Jun 30
  const fyStart = m >= 7 ? y : y - 1;
  return { start: `${fyStart}-07-01`, end: `${fyStart + 1}-06-30`, label: `FY ${fiscalYearOf(ref)}` };
}
