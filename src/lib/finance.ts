// Financial suite: P&L metrics, revenue reconciliation, CA-ready CSV pack.
//
//   EBITDA              = Net Booking Revenue − (Running + Managing)
//   Net Profit Before Tax = EBITDA − (Gateway Fees + CapEx Depreciation)
//
// Quoted prices are tax-inclusive (VAT 15%): CollectedTax = amount × 15/115.

import { db } from "@/lib/db";
import { diffDays } from "@/lib/tz";

export interface FinanceMetrics {
  start: string;
  end: string;
  label: string;
  bookingsCount: number;
  grossCollections: number; // all money in (CONFIRMED bookings, amountPaid)
  onlineCollections: number; // UPI/WALLET/CARD via online channel
  venueCollections: number; // CASH/POS walk-in
  pendingToCollect: number; // balances not yet collected
  gatewayFees: number;
  collectedTax: number;
  netBookingRevenue: number; // gross − collected tax
  runningExpenses: number;
  managingExpenses: number;
  upgradeExpenses: number;
  totalExpenses: number;
  ebitda: number;
  depreciation: number;
  netProfitBeforeTax: number;
  marginPct: number;
  expenseCount: number;
  daily: Array<{ day: string; revenue: number; expenses: number }>;
}

const pad = (n: number) => String(n).padStart(2, "0");

async function computeFinanceWithRows(start: string, end: string, label: string) {
  const settings = await db.settings.findUnique({ where: { id: "main" } });
  const taxPct = settings?.taxPct ?? 15;
  const feePct = settings?.gatewayFeePct ?? 2;
  const taxShare = taxPct / (100 + taxPct); // tax-inclusive price → VAT component

  const [bookings, expenses] = await Promise.all([
    db.booking.findMany({
      where: { date: { gte: start, lte: end }, status: "CONFIRMED" },
      orderBy: { date: "asc" },
      include: { slots: true },
    }),
    db.expense.findMany({
      where: { date: { gte: start, lte: end } },
      orderBy: { date: "asc" },
    }),
  ]);

  let gross = 0, online = 0, venue = 0, pending = 0, fees = 0, tax = 0;
  const dailyMap = new Map<string, { revenue: number; expenses: number }>();
  const bump = (date: string, key: "revenue" | "expenses", v: number) => {
    const e = dailyMap.get(date) ?? { revenue: 0, expenses: 0 };
    e[key] += v;
    dailyMap.set(date, e);
  };

  for (const b of bookings) {
    gross += b.amountPaid;
    pending += b.pendingBalance;
    const isOnline = b.channel === "ONLINE" || ["UPI", "WALLET", "CARD"].includes(b.paymentMethod);
    if (isOnline) {
      online += b.amountPaid;
      fees += (b.amountPaid * feePct) / 100;
    } else {
      venue += b.amountPaid;
    }
    tax += b.amountPaid * taxShare;
    bump(b.date, "revenue", b.amountPaid);
  }
  fees = Math.round(fees * 100) / 100;
  tax = Math.round(tax * 100) / 100;

  let running = 0, managing = 0, upgrade = 0;
  for (const e of expenses) {
    if (e.category === "RUNNING") running += e.amount;
    else if (e.category === "MANAGING") managing += e.amount;
    else upgrade += e.amount;
    bump(e.date, "expenses", e.amount);
  }

  // Depreciation prorated over the selected period (days/365), assets purchased
  // within the window depreciate from purchase date.
  const totalDays = Math.max(1, diffDays(start, end) + 1);
  const assets = expenses.filter((e) => e.category === "UPGRADE" && e.annualDep);
  let depreciation = 0;
  for (const a of assets) {
    const effStart = a.date > start ? a.date : start;
    const days = diffDays(effStart, end) + 1;
    if (days <= 0) continue;
    depreciation += ((a.annualDep ?? 0) * days) / 365;
  }
  depreciation = Math.round(depreciation * 100) / 100;

  const netRevenue = Math.round((gross - tax) * 100) / 100;
  const ebitda = Math.round((netRevenue - running - managing) * 100) / 100;
  const npbt = Math.round((ebitda - fees - depreciation) * 100) / 100;
  const marginPct = netRevenue > 0 ? Math.round((npbt / netRevenue) * 1000) / 10 : 0;

  // day-by-day series across the selected range — zero-filled so the graph
  // shows quiet days too, not just the days something happened
  const daily: Array<{ day: string; revenue: number; expenses: number }> = [];
  for (let i = 0; i < totalDays; i++) {
    const [y, m, d] = start.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + i));
    const iso = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
    const e = dailyMap.get(iso);
    daily.push({ day: iso, revenue: Math.round(e?.revenue ?? 0), expenses: Math.round(e?.expenses ?? 0) });
  }

  const metrics: FinanceMetrics = {
    start, end, label,
    bookingsCount: bookings.length,
    grossCollections: Math.round(gross * 100) / 100,
    onlineCollections: Math.round(online * 100) / 100,
    venueCollections: Math.round(venue * 100) / 100,
    pendingToCollect: Math.round(pending * 100) / 100,
    gatewayFees: fees,
    collectedTax: tax,
    netBookingRevenue: netRevenue,
    runningExpenses: Math.round(running * 100) / 100,
    managingExpenses: Math.round(managing * 100) / 100,
    upgradeExpenses: Math.round(upgrade * 100) / 100,
    totalExpenses: Math.round((running + managing + upgrade) * 100) / 100,
    ebitda,
    depreciation,
    netProfitBeforeTax: npbt,
    marginPct,
    expenseCount: expenses.length,
    daily,
  };
  return { metrics, bookings, expenses, settings };
}

export async function computeFinance(start: string, end: string, label: string): Promise<FinanceMetrics> {
  const { metrics } = await computeFinanceWithRows(start, end, label);
  return metrics;
}

// ------------------------------------------------------------- CSV export ---

export function csvEsc(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function buildAccountingPackCsv(start: string, end: string): Promise<string> {
  const { metrics: m, bookings, expenses, settings } = await computeFinanceWithRows(start, end, "Export");
  const L: string[] = [];

  const pct = (n: number) => Math.round(n * 100) / 100;

  // ---- Section 1: Trial Balance summary
  L.push("TRIAL BALANCE SUMMARY");
  L.push(`KickOff Arena (MVP demo data),Period,${start} to ${end}`);
  L.push("Account,Debit (BDT),Credit (BDT)");
  L.push(`Net Booking Revenue,,,${pct(m.netBookingRevenue)}`);
  L.push(`Collected Tax (VAT) payable,,,${pct(m.collectedTax)}`);
  L.push(`Running Expenses (CoGS),${pct(m.runningExpenses)},`);
  L.push(`Managing Costs (OpEx),${pct(m.managingExpenses)},`);
  L.push(`CapEx Depreciation,${pct(m.depreciation)},`);
  L.push(`Payment Gateway Fees,${pct(m.gatewayFees)},`);
  L.push(`Net Profit Before Tax,${pct(Math.max(0, m.netProfitBeforeTax))},`);
  L.push("");

  // ---- Section 2: Expense ledger
  L.push("EXPENSE LEDGER (ITEMIZED)");
  L.push("Date,Category,Treatment,Title,Vendor,Vendor VAT/Tax ID,Amount (BDT),Tax component,Payment mode,Asset class,Useful life (yrs),Annual depreciation (BDT),Receipt");
  const treatment: Record<string, string> = { RUNNING: "Direct Cost (CoGS) – 100% deductible", MANAGING: "Operating Expense – 100% deductible", UPGRADE: "Capital Expenditure – capitalized & depreciated" };
  for (const e of expenses) {
    L.push([e.date, e.category, treatment[e.category] ?? e.category, csvEsc(e.title), csvEsc(e.vendorName), csvEsc(e.vendorTaxId), pct(e.amount), pct(e.taxAmount), e.paymentMode, csvEsc(e.assetClass), e.usefulLife ?? "", e.annualDep ?? "", csvEsc(e.receiptName ?? (e.receiptData ? "attached" : ""))].join(","));
  }
  L.push("");

  // ---- Section 3: Revenue register
  L.push("REVENUE REGISTER");
  L.push("Booking ID,Service date,Slots,Guest,Phone,Quoted (BDT),Paid (BDT),Balance (BDT),Method,Channel,Advance only");
  for (const b of bookings) {
    const slots = b.slots.map((s) => `${s.date} ${Math.floor(s.startMin / 60)}:${pad(s.startMin % 60)}(${s.durationMins}m)`).join(" + ");
    L.push([b.ref, b.date, csvEsc(slots), csvEsc(b.guestName), csvEsc(b.guestPhone), b.totalQuoted, b.amountPaid, b.pendingBalance, b.paymentMethod, b.channel, b.advanceOnly ? "yes" : "no"].join(","));
  }
  L.push("");

  // ---- Section 4: Fixed asset (upgrade) schedule
  L.push("FIXED ASSET (UPGRADE) SCHEDULE");
  L.push(`Asset,Asset class,Purchase date,Cost (BDT),Useful life (yrs),Annual depreciation (BDT),Depreciation for period (BDT)`);
  for (const a of expenses.filter((e) => e.category === "UPGRADE")) {
    const effStart = a.date > start ? a.date : start;
    const days = diffDays(effStart, end) + 1;
    const depPeriod = a.annualDep ? pct(((a.annualDep ?? 0) * days) / 365) : "";
    L.push([csvEsc(a.title), csvEsc(a.assetClass), a.date, pct(a.amount), a.usefulLife ?? "", a.annualDep ?? "", depPeriod].join(","));
  }
  L.push("");

  // ---- Section 5: Reconciliation
  L.push("REVENUE RECONCILIATION");
  L.push("Head,Amount (BDT)");
  L.push(`Gross collections,${pct(m.grossCollections)}`);
  L.push(`  Online settlements (UPI/Wallet/Card),${pct(m.onlineCollections)}`);
  L.push(`  Venue collections (Cash/POS),${pct(m.venueCollections)}`);
  L.push(`Payment gateway commission @${settings?.gatewayFeePct ?? 2}%,${pct(m.gatewayFees)}`);
  L.push(`Collected tax (VAT ${settings?.taxPct ?? 15}% incl.),${pct(m.collectedTax)}`);
  L.push(`Net booking revenue,${pct(m.netBookingRevenue)}`);
  L.push(`Pending balance to collect at venue,${pct(m.pendingToCollect)}`);
  L.push("");
  L.push(`Generated by KickOff Arena Owner Portal on ${new Date().toISOString()}`);

  return L.join("\n");
}
