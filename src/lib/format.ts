// Shared, client-safe formatters — Bangladesh (BDT ৳, en grouping, Dhaka dates)

const TAKA = "\u09F3"; // ৳ Bengali taka sign

export function bdt(n: number, opts?: { decimals?: boolean }): string {
  return `${TAKA}${n.toLocaleString("en-IN", {
    minimumFractionDigits: opts?.decimals ? 2 : 0,
    maximumFractionDigits: opts?.decimals ? 2 : 0,
  })}`;
}

export function bdtPlain(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export function minToLabel(startMin: number, durationMins: number): string {
  const h24 = Math.floor(startMin / 60);
  const mm = startMin % 60;
  const end = startMin + durationMins;
  const eh24 = Math.floor(end / 60);
  const emm = end % 60;
  const f = (h: number, m: number) => `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}${h >= 12 ? "pm" : "am"}`;
  return `${f(h24, mm)} – ${f(eh24, emm)}`;
}

export const CATEGORY_META: Record<string, { label: string; treatment: string; color: string }> = {
  RUNNING: { label: "Running", treatment: "Direct Cost (CoGS) — 100% deductible now", color: "bg-[rgba(210,153,42,0.14)] text-[#e3c078] border-[rgba(210,153,42,0.4)]" },
  MANAGING: { label: "Managing", treatment: "Operating Expense — 100% deductible overhead", color: "bg-[rgba(59,130,246,0.14)] text-[#9cc3f7] border-[rgba(59,130,246,0.4)]" },
  UPGRADE: { label: "Upgrade", treatment: "Capital Expenditure — capitalized & depreciated", color: "bg-[rgba(240,36,117,0.14)] text-[#ff8ab8] border-[rgba(240,36,117,0.45)]" },
};

// booking-status chips live in the components that render them; the
// vocabularies themselves live in @/lib/state (BookingStatus etc.)

export function niceDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const PAYMENT_METHODS: Record<string, { label: string; color: string }> = {
  BKASH: { label: "bKash", color: "#e2136e" },
  NAGAD: { label: "Nagad", color: "#f6921e" },
  ROCKET: { label: "Rocket", color: "#8c3494" },
  CARD: { label: "Card", color: "#161e30" },
  CASH: { label: "Cash", color: "#55850a" },
  POS: { label: "POS", color: "#0f5ec2" },
};

// On-dark chart variants of the payment brand colours. The raw brand hexes
// above were tuned for the old light cards — Card #161e30 and Cash #55850a
// sink into the FC27 dark canvas. Each brand maps onto the nearest FC27
// token family (pink/amber/white/grey/green/status-blue) so every pie slice
// and treemap tile stays legible on .ad-card panels.
export const PAYMENT_CHART_DARK: Record<string, string> = {
  BKASH: "#f02475",
  NAGAD: "#f6a723",
  ROCKET: "#E7E7E3",
  CARD: "#8C8D8A",
  CASH: "#07F468",
  POS: "#9cc3f7",
};
