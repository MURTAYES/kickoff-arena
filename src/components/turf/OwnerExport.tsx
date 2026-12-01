"use client";

// One-Click CA Export — control-room edition: standardized CSV accounting
// pack download + printable PDF accounting pack (Trial Balance, Expense
// Ledger, Revenue Register, Fixed Asset Schedule) — PRD §5.3.

import { useEffect, useState } from "react";
import { Loader2, FileDown, Printer, FileText, BarChart3, Wallet, PieChart as PieIcon, CreditCard, Radar as RadarIcon, ScatterChart as ScatterChartIcon, LayoutGrid } from "lucide-react";
import { TIP } from "./owner/tip";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend, BarChart, Bar,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ScatterChart, Scatter, Treemap,
} from "recharts";
import { toast } from "sonner";
import { bdt, niceDate, PAYMENT_METHODS, PAYMENT_CHART_DARK } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";
import { useAsyncData, asyncData } from "@/state/use-async-data";

interface PackExpense {
  id: string; date: string; category: string; title: string; amount: number; taxAmount: number;
  vendorName?: string | null; vendorTaxId?: string | null; paymentMode: string;
  assetClass?: string | null; usefulLife?: number | null; annualDep?: number | null;
  receiptName?: string | null; receiptData?: string | null;
}
interface PackBooking {
  ref: string; date: string; guestName: string; guestPhone: string;
  totalQuoted: number; amountPaid: number; pendingBalance: number;
  paymentMethod: string; channel: string; advanceOnly: boolean;
  slots: { startMin: number; durationMins: number }[];
}
interface Pack {
  turfName: string; location: string; gatewayFeePct: number; taxPct: number;
  start: string; end: string;
  metrics: {
    grossCollections: number; onlineCollections: number; venueCollections: number;
    gatewayFees: number; collectedTax: number; netBookingRevenue: number;
    runningExpenses: number; managingExpenses: number; upgradeExpenses: number;
    ebitda: number; depreciation: number; netProfitBeforeTax: number; marginPct: number;
    pendingToCollect: number; bookingsCount: number; expenseCount: number;
  };
  expenses: PackExpense[];
  bookings: PackBooking[];
  generatedAt: string;
}

const RANGES = [
  { id: "month", label: "This Month" },
  { id: "quarter", label: "Quarter" },
  { id: "fy", label: "Fiscal Year" },
] as const;

// expense mix slices match the category chips (Running=amber, Managing=blue
// status, Upgrade=green — same lime chip the expense ledger uses)
const AXIS = "#8C8D8A";
const EXPENSE_COLORS = ["#d2992a", "#3b82f6", "#07F468"];

function dayLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}`;
}

function eachDay(start: string, end: string): string[] {
  const out: string[] = [];
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  const a = Date.UTC(sy, sm - 1, sd);
  const b = Date.UTC(ey, em - 1, ed);
  for (let t = a; t <= b; t += 86_400_000) {
    const d = new Date(t);
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`);
  }
  return out;
}

function hm(min: number) {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

const hourTick = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "pm" : "am"}`;
const CAT_LABEL: Record<string, string> = { RUNNING: "Running (CoGS)", MANAGING: "Managing (OpEx)", UPGRADE: "Upgrade (CapEx)" };

// treemap tile — flat rounded block, label + amount when the tile is big enough
interface TmCellProps {
  x?: number; y?: number; width?: number; height?: number; name?: string; size?: number;
  payload?: { name?: string; size?: number; fill?: string } | undefined;
}
function TmCell({ x, y, width, height, name, size, payload }: TmCellProps) {
  if (x == null || y == null || !width || !height) return null;
  const label = name ?? payload?.name ?? "";
  const fill = payload?.fill ?? "#0C0C0C";
  const ink = ["#07F468", "#f6a723", "#f6921e", "#E7E7E3", "#9cc3f7"].includes(fill) ? "#0C0C0C" : "#ffffff";
  const subInk = ink === "#0C0C0C" ? "rgba(12,12,12,0.62)" : "rgba(255,255,255,0.72)";
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={4} fill={fill} stroke="rgba(255,255,255,0.14)" strokeWidth={1} />
      {width > 78 && height > 52 && (
        <>
          <text x={x + 12} y={y + 22} fill={ink} fontSize={13.5} fontWeight={800}>{label}</text>
          <text x={x + 12} y={y + 41} fill={subInk} fontSize={12.5} fontWeight={700}>
            ৳{Number(size ?? payload?.size ?? 0).toLocaleString("en-IN")}
          </text>
        </>
      )}
    </g>
  );
}

export default function ExportPanel() {
  const [range, setRange] = useState<"month" | "quarter" | "fy">("month");
  const [printing, setPrinting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // async data machine — the old silent catch used to spin forever on failure
  const packQ = useAsyncData<Pack>(async () => {
    const r = await ownerFetch(`/api/owner/pack?range=${range}`);
    if (!r.ok) throw new Error("Could not generate the reports pack");
    return (await r.json()) as Pack;
  }, [range]);
  const pack = asyncData(packQ.state);

  // print flow: let the print overlay paint, then open the print dialog.
  // The timer lives in an effect so unmounting mid-wait cleans it up (the
  // old bare setTimeout could print a torn-down page).
  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 150);
    return () => clearTimeout(t);
  }, [printing]);

  if (!pack) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        {packQ.state.phase === "error" ? (
          <>
            <p className="text-[13px] font-bold text-[#e5484d]">Could not load the reports pack.</p>
            <button onClick={packQ.reload} className="ad-btn ad-btn-ghost ad-btn-sm">Try again</button>
          </>
        ) : (
          <Loader2 className="h-7 w-7 animate-spin text-[#C2C2BE]" />
        )}
      </div>
    );
  }

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      // fetch → blob so the Authorization header rides along (cookie may be
      // blocked inside the preview iframe).
      const r = await ownerFetch(`/api/owner/export?range=${range}`);
      if (!r.ok) {
        toast.error("Could not generate the CSV pack");
        return;
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kickoff-accounting-pack-${range}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("CSV accounting pack downloading");
    } finally {
      setDownloading(false);
    }
  };

  const printPack = () => {
    if (!pack) return;
    setPrinting(true); // the effect above opens the dialog once the overlay paints
  };

  const m = pack.metrics;
  const assets = pack.expenses.filter((e) => e.category === "UPGRADE");

  // ---- visual summary data, aggregated straight off the pack -------------
  const revByDate = new Map<string, number>();
  for (const b of pack.bookings) revByDate.set(b.date, (revByDate.get(b.date) ?? 0) + b.amountPaid);
  const expByDate = new Map<string, number>();
  for (const e of pack.expenses) expByDate.set(e.date, (expByDate.get(e.date) ?? 0) + e.amount);
  const dailySeries = eachDay(pack.start, pack.end).map((day) => ({
    name: dayLabel(day),
    revenue: Math.round(revByDate.get(day) ?? 0),
    expenses: Math.round(expByDate.get(day) ?? 0),
  }));
  const methodRows = Object.entries(
    pack.bookings.reduce<Record<string, { count: number; revenue: number }>>((acc, b) => {
      const k = b.paymentMethod || "OTHER";
      acc[k] = acc[k] ?? { count: 0, revenue: 0 };
      acc[k].count += 1;
      acc[k].revenue += b.amountPaid;
      return acc;
    }, {}),
  ).map(([k, v]) => ({ name: PAYMENT_METHODS[k]?.label ?? k, color: PAYMENT_CHART_DARK[k] ?? "#8C8D8A", ...v }))
    .sort((a, b) => b.revenue - a.revenue);
  const expenseMix = [
    { name: "Running (CoGS)", value: m.runningExpenses },
    { name: "Managing (OpEx)", value: m.managingExpenses },
    { name: "Upgrade (CapEx)", value: m.upgradeExpenses },
  ].filter((x) => x.value > 0);

  // ---- deep analytics, aggregated straight off the pack -------------------
  // radar — revenue by weekday (Mon-first fixture order)
  const dowRev = new Map<number, number>();
  for (const b of pack.bookings) {
    const [y, mm, dd] = b.date.split("-").map(Number);
    const dow = new Date(Date.UTC(y, mm - 1, dd)).getUTCDay();
    dowRev.set(dow, (dowRev.get(dow) ?? 0) + b.amountPaid);
  }
  const radarData = ([[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as [number, string][])
    .map(([d, l]) => ({ dow: l, revenue: Math.round(dowRev.get(d) ?? 0) }));

  // scatter — every sold slot as a point: kick-off hour vs its taka share
  const slotPoints: { hour: number; value: number }[] = [];
  for (const b of pack.bookings) {
    const share = b.slots.length > 0 ? b.amountPaid / b.slots.length : 0;
    for (const s of b.slots) slotPoints.push({ hour: Math.floor(s.startMin / 60), value: Math.round(share) });
  }

  // treemap — expense ledger grouped by category
  const expTm = Object.entries(
    pack.expenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + e.amount;
      return acc;
    }, {}),
  )
    .map(([cat, amt], i) => ({ name: CAT_LABEL[cat] ?? cat, size: Math.round(amt), fill: EXPENSE_COLORS[i % EXPENSE_COLORS.length] }))
    .sort((a, b) => b.size - a.size);

  // histogram — booking values in ৳500 bins
  const BIN = 500;
  const maxAmt = pack.bookings.reduce((a, b) => Math.max(a, b.amountPaid), 0);
  const binCount = Math.min(10, Math.max(1, Math.ceil(maxAmt / BIN) || 1));
  const hist = Array.from({ length: binCount }, (_, i) => ({
    name: `৳${(i * BIN).toLocaleString("en-IN")}–${((i + 1) * BIN).toLocaleString("en-IN")}`,
    count: 0,
  }));
  for (const b of pack.bookings) hist[Math.min(binCount - 1, Math.floor(b.amountPaid / BIN))].count += 1;

  return (
    <>
      {/* ---- Screen view ---- */}
      <div className="space-y-4 print-hide">
        {/* poster hero — the pack as a scoreboard, photo wing from the pitch */}
        <div className="ad-hero relative overflow-hidden">
          <div className="relative z-[1] p-5 sm:p-7 lg:pr-[330px]">
            <div aria-hidden className="ad-hero-lines" />
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="ad-eyebrow">Reports · CA export</div>
                <h2 className="fc-display uppercase text-white leading-[0.92] mt-2 text-[2rem] sm:text-[2.7rem]">
                  Audit-ready<br /><span className="inline-block sm:ml-12">pack</span>
                </h2>
                <p className="mt-2 max-w-md text-[13px] font-semibold text-[#C2C2BE]">
                  Trial balance, expense ledger, revenue register and asset schedule — {pack.start} → {pack.end}, signed off by your Chartered Accountant.
                </p>
              </div>
              <div className="ad-seg-hero shrink-0" role="group" aria-label="Date range">
                {RANGES.map((r) => (
                  <button key={r.id} onClick={() => setRange(r.id)} data-active={range === r.id} className="ad-seg-btn">{r.label}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="ad-hero-wing hidden md:block w-[310px]">
            <img src="/book-hero.png" alt="" width={1344} height={768} />
            <div className="ad-hero-wing-fade" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><FileDown className="h-4 w-4 text-[#07F468]" /> CSV accounting pack</h3>
            <p className="text-[13px] font-semibold text-[#A3A4A0] mt-2 mb-3">
              Contains: Trial Balance summary • itemized Expense Ledger with receipt tags &amp; vendor VAT IDs • Revenue Register • Fixed Asset (Upgrade) Schedule with depreciation.
            </p>
            <button onClick={downloadCsv} disabled={downloading} className="ad-btn ad-btn-lime w-full">
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Download CSV pack
            </button>
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><Printer className="h-4 w-4 text-[#C2C2BE]" /> PDF accounting pack</h3>
            <p className="text-[13px] font-semibold text-[#A3A4A0] mt-2 mb-3">
              Formatted A4 statements your CA can sign off. Opens the print dialog — choose <b className="text-[#A3A4A0]">Save as PDF</b>.
            </p>
            <button onClick={printPack} disabled={printing} className="ad-btn ad-btn-ghost !text-[#C2C2BE] hover:!text-[#E7E7E3] w-full">
              {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Open PDF pack
            </button>
          </div>
        </div>

        {/* visual summary — the same numbers the CA pack carries, drawn */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="ad-card p-4 lg:col-span-2">
            <h3 className="ad-card-hd flex items-center gap-2"><BarChart3 className="h-4 w-4 text-[#C2C2BE]" /> Revenue vs expenses — day by day</h3>
            <div className="h-60 mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="packRevFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0ab751" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#0ab751" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} minTickGap={28} />
                  <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                  <Tooltip formatter={(v, n) => [bdt(Number(v)), String(n)]} {...TIP} cursor={{ stroke: "rgba(255,255,255,0.35)", strokeDasharray: "4 4" }} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0ab751" strokeWidth={2.5} fill="url(#packRevFill)" dot={false} activeDot={{ r: 4 }} />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#e5484d" strokeWidth={2} fillOpacity={0} strokeDasharray="6 4" dot={false} activeDot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex items-center gap-4 text-[12px] font-bold text-[#C2C2BE]">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#0ab751]" /> Revenue</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[#e5484d]" /> Expenses</span>
            </div>
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><Wallet className="h-4 w-4 text-[#C2C2BE]" /> Cash vs digital</h3>
            {m.grossCollections <= 0 ? (
              <div className="h-56 flex items-center justify-center text-[13px] text-[#A3A4A0]">No collections in this period</div>
            ) : (
              <div className="h-56 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[{ name: "Digital", value: m.onlineCollections, fill: "#E7E7E3" }, { name: "Cash at venue", value: m.venueCollections, fill: "#07F468" }]}
                      dataKey="value" nameKey="name" outerRadius="88%" innerRadius="48%"
                      stroke="#0C0C0C" strokeWidth={2}
                    >
                      <Cell fill="#E7E7E3" />
                      <Cell fill="#07F468" />
                    </Pie>
                    <Tooltip formatter={(v, n) => [`${bdt(Number(v))} · ${Math.round((Number(v) / m.grossCollections) * 100)}%`, String(n)]} {...TIP} />
                    <Legend wrapperStyle={{ fontSize: 11.5 }} formatter={(value) => <span style={{ color: "#C2C2BE" }}>{value}</span>} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><PieIcon className="h-4 w-4 text-[#C2C2BE]" /> Expense mix</h3>
            {expenseMix.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-[13px] text-[#A3A4A0]">No expenses in this period</div>
            ) : (
              <div className="h-56 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={expenseMix} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="82%" paddingAngle={3} stroke="#0C0C0C">
                      {expenseMix.map((_, i) => <Cell key={i} fill={EXPENSE_COLORS[i % EXPENSE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => bdt(Number(v))} {...TIP} />
                    <Legend wrapperStyle={{ fontSize: 11.5 }} formatter={(value) => <span style={{ color: "#C2C2BE" }}>{value}</span>} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="ad-card p-4 lg:col-span-2">
            <h3 className="ad-card-hd flex items-center gap-2"><CreditCard className="h-4 w-4 text-[#C2C2BE]" /> Revenue by payment method</h3>
            {methodRows.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-[13px] text-[#A3A4A0]">No bookings in this period</div>
            ) : (
              <div className="h-48 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={methodRows} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                    <Tooltip formatter={(v, n, p) => [`${bdt(Number(v))} · ${p.payload.count} bookings`, String(n)]} {...TIP} cursor={{ fill: "rgba(7,244,104,0.12)" }} />
                    <Bar dataKey="revenue" name="Revenue" radius={[4, 4, 0, 0]} maxBarSize={44}>
                      {methodRows.map((r) => <Cell key={r.name} fill={r.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* deep analytics — radar / scatter / treemap / histogram, same pack numbers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><RadarIcon className="h-4 w-4 text-[#C2C2BE]" /> Weekday rhythm — revenue radar</h3>
            <div className="h-64 mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="74%">
                  <PolarGrid stroke="rgba(255,255,255,0.14)" />
                  <PolarAngleAxis dataKey="dow" tick={{ fontSize: 12, fill: AXIS }} />
                  <PolarRadiusAxis tick={false} axisLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)} width={34} />
                  <Radar dataKey="revenue" name="Revenue" stroke="#07F468" fill="#07F468" fillOpacity={0.22} strokeWidth={2.5} dot={{ r: 3, fill: "#07F468", strokeWidth: 0 }} />
                  <Tooltip formatter={(v) => [bdt(Number(v)), "Revenue collected"]} {...TIP} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><ScatterChartIcon className="h-4 w-4 text-[#C2C2BE]" /> Kick-off hour vs slot value</h3>
            {slotPoints.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-[13px] text-[#A3A4A0]">No bookings in this period</div>
            ) : (
              <div className="h-64 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 12, right: 16, left: -8, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                    <XAxis type="number" dataKey="hour" domain={[6, 23]} ticks={[6, 9, 12, 15, 18, 21, 23]} tickFormatter={hourTick} tick={{ fontSize: 11.5, fill: AXIS }} stroke={AXIS} tickLine={false} />
                    <YAxis type="number" dataKey="value" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                    <Tooltip formatter={(v, n) => [n === "hour" ? hourTick(Number(v)) : bdt(Number(v)), n === "hour" ? "Kick-off" : "Slot value"]} {...TIP} cursor={{ strokeDasharray: "4 4", stroke: "rgba(255,255,255,0.35)" }} />
                    <Scatter data={slotPoints} fill="#07F468" fillOpacity={0.75} stroke="#0C0C0C" strokeWidth={0.8} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><LayoutGrid className="h-4 w-4 text-[#C2C2BE]" /> Expense ledger — treemap by category</h3>
            <div className="h-64 mt-2">
              {expTm.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No expenses in this period</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <Treemap data={expTm} dataKey="size" stroke="rgba(255,255,255,0.14)" isAnimationActive={false} content={<TmCell />}>
                  {/* recharts picks the Tooltip child up via findChildByType */}
                  <Tooltip formatter={(v) => [bdt(Number(v)), "Spend"]} {...TIP} />
                </Treemap>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd flex items-center gap-2"><BarChart3 className="h-4 w-4 text-[#C2C2BE]" /> Booking values — histogram (৳500 bins)</h3>
            <div className="h-64 mt-2">
              {pack.bookings.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No bookings in this period</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hist} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: AXIS }} stroke={AXIS} tickLine={false} interval={0} angle={-24} textAnchor="end" height={44} />
                    <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} allowDecimals={false} width={40} />
                    <Tooltip formatter={(v) => [`${v}`, "Bookings"]} {...TIP} cursor={{ fill: "rgba(7,244,104,0.12)" }} />
                    <Bar dataKey="count" name="Bookings" fill="#07F468" radius={[4, 4, 0, 0]} maxBarSize={46} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* contents preview */}
        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><FileText className="h-4 w-4 text-[#e5484d]" /> Pack contents — {m.bookingsCount} bookings • {m.expenseCount} expenses</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px] mt-3">
            {[
              ["Gross collections", bdt(m.grossCollections)],
              ["Net booking revenue", bdt(m.netBookingRevenue)],
              ["EBITDA", bdt(m.ebitda)],
              ["Net profit before tax", bdt(m.netProfitBeforeTax)],
              ["Running (CoGS)", bdt(m.runningExpenses)],
              ["Managing (OpEx)", bdt(m.managingExpenses)],
              ["CapEx purchases", bdt(m.upgradeExpenses)],
              ["Depreciation (period)", bdt(m.depreciation)],
            ].map(([k, v]) => (
              <div key={k} className="ad-card-flat p-2.5">
                <div className="text-[12px] text-[#C2C2BE]">{k}</div>
                <div className="font-bold text-sm mt-0.5 text-[#E7E7E3]">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---- Print view (only visible when printing) ---- */}
      <div className="hidden print:block print-area text-black text-[11px] leading-tight">
        <div style={{ borderBottom: "2px solid #000", paddingBottom: 6, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{pack.turfName} — Accounting Pack</div>
              <div style={{ fontSize: 10 }}>{pack.location}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontWeight: 700 }}>Period: {pack.start} → {pack.end}</div>
              <div>Generated: {new Date(pack.generatedAt).toLocaleString("en-GB")}</div>
              <div>Prepared for Chartered Accountant review</div>
            </div>
          </div>
        </div>

        {/* 1. P&L */}
        <h2 style={{ fontSize: 12, fontWeight: 800, margin: "10px 0 4px" }}>1. Profit &amp; Loss Summary</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {[
              ["Net booking revenue (after VAT)", bdt(m.netBookingRevenue), false],
              ["Running expenses (CoGS)", `− ${bdt(m.runningExpenses)}`, false],
              ["Managing costs (OpEx)", `− ${bdt(m.managingExpenses)}`, false],
              ["Gross operating profit (EBITDA)", bdt(m.ebitda), true],
              ["Payment gateway fees", `− ${bdt(m.gatewayFees)}`, false],
              ["CapEx depreciation", `− ${bdt(m.depreciation)}`, false],
              ["Net profit before tax", bdt(m.netProfitBeforeTax), true],
            ].map(([k, v, strong], i) => (
              <tr key={i} style={{ borderTop: strong ? "1.5px solid #000" : "1px solid #ccc" }}>
                <td style={{ padding: "3px 4px", fontWeight: strong ? 700 : 400 }}>{k as string}</td>
                <td style={{ padding: "3px 4px", textAlign: "right", fontWeight: strong ? 800 : 400 }}>{v as string}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* 2. Reconciliation */}
        <h2 style={{ fontSize: 12, fontWeight: 800, margin: "10px 0 4px" }}>2. Revenue Reconciliation</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {[
              ["Gross collections", bdt(m.grossCollections)],
              ["Online settlements (bKash/Nagad/Card)", bdt(m.onlineCollections)],
              ["Venue collections (Cash/POS)", bdt(m.venueCollections)],
              [`Payment gateway commission (${pack.gatewayFeePct}%)`, bdt(m.gatewayFees)],
              [`Collected tax — VAT ${pack.taxPct}% (incl. in price)`, bdt(m.collectedTax)],
              ["Pending advance balances at venue", bdt(m.pendingToCollect)],
            ].map(([k, v], i) => (
              <tr key={i} style={{ borderTop: "1px solid #ccc" }}>
                <td style={{ padding: "3px 4px" }}>{k}</td>
                <td style={{ padding: "3px 4px", textAlign: "right" }}>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* 3. Trial balance */}
        <h2 style={{ fontSize: 12, fontWeight: 800, margin: "10px 0 4px" }}>3. Trial Balance Summary</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderTop: "1.5px solid #000", borderBottom: "1.5px solid #000" }}>
              <th style={{ padding: "3px 4px", textAlign: "left" }}>Account</th>
              <th style={{ padding: "3px 4px", textAlign: "right" }}>Debit (৳)</th>
              <th style={{ padding: "3px 4px", textAlign: "right" }}>Credit (৳)</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Net booking revenue", "", bdt(m.netBookingRevenue)],
              ["Collected tax (VAT) payable", "", bdt(m.collectedTax)],
              ["Running expenses (CoGS)", bdt(m.runningExpenses), ""],
              ["Managing costs (OpEx)", bdt(m.managingExpenses), ""],
              ["CapEx depreciation", bdt(m.depreciation), ""],
              ["Payment gateway fees", bdt(m.gatewayFees), ""],
            ].map((r, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #ccc" }}>
                <td style={{ padding: "3px 4px" }}>{r[0]}</td>
                <td style={{ padding: "3px 4px", textAlign: "right" }}>{r[1]}</td>
                <td style={{ padding: "3px 4px", textAlign: "right" }}>{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* 4. Expense ledger */}
        <h2 style={{ fontSize: 12, fontWeight: 800, margin: "10px 0 4px" }}>4. Expense Ledger (itemized, {pack.expenses.length} entries)</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderTop: "1.5px solid #000", borderBottom: "1.5px solid #000" }}>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Date</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Item</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Bucket</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Vendor / VAT ID</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Amount</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Tax</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Mode</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Receipt</th>
            </tr>
          </thead>
          <tbody>
            {pack.expenses.map((e) => (
              <tr key={e.id} style={{ borderBottom: "1px solid #ddd" }}>
                <td style={{ padding: "2px 3px" }}>{e.date}</td>
                <td style={{ padding: "2px 3px" }}>{e.title}</td>
                <td style={{ padding: "2px 3px" }}>{e.category}</td>
                <td style={{ padding: "2px 3px" }}>{e.vendorName || "—"}{e.vendorTaxId ? ` (${e.vendorTaxId})` : ""}</td>
                <td style={{ padding: "2px 3px", textAlign: "right" }}>{e.amount.toLocaleString("en-GB")}</td>
                <td style={{ padding: "2px 3px", textAlign: "right" }}>{e.taxAmount.toLocaleString("en-GB")}</td>
                <td style={{ padding: "2px 3px" }}>{e.paymentMode}</td>
                <td style={{ padding: "2px 3px" }}>{e.receiptData || e.receiptName ? "Yes" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* 5. Revenue register */}
        <h2 style={{ fontSize: 12, fontWeight: 800, margin: "10px 0 4px" }}>5. Revenue Register ({pack.bookings.length} confirmed bookings)</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderTop: "1.5px solid #000", borderBottom: "1.5px solid #000" }}>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Booking ID</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Date</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Slots</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Guest / Phone</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Quoted</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Paid</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Balance</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Method</th>
            </tr>
          </thead>
          <tbody>
            {pack.bookings.map((b) => (
              <tr key={b.ref} style={{ borderBottom: "1px solid #ddd" }}>
                <td style={{ padding: "2px 3px" }}>{b.ref}</td>
                <td style={{ padding: "2px 3px" }}>{b.date}</td>
                <td style={{ padding: "2px 3px" }}>{b.slots.map((s) => `${hm(s.startMin)}(${s.durationMins}m)`).join("+")}</td>
                <td style={{ padding: "2px 3px" }}>{b.guestName} / {b.guestPhone}</td>
                <td style={{ padding: "2px 3px", textAlign: "right" }}>{b.totalQuoted.toLocaleString("en-GB")}</td>
                <td style={{ padding: "2px 3px", textAlign: "right" }}>{b.amountPaid.toLocaleString("en-GB")}</td>
                <td style={{ padding: "2px 3px", textAlign: "right" }}>{b.pendingBalance.toLocaleString("en-GB")}</td>
                <td style={{ padding: "2px 3px" }}>{b.paymentMethod || "—"}{b.advanceOnly ? " (adv)" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* 6. Fixed assets */}
        <h2 style={{ fontSize: 12, fontWeight: 800, margin: "10px 0 4px" }}>6. Fixed Asset (Upgrade) Schedule</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderTop: "1.5px solid #000", borderBottom: "1.5px solid #000" }}>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Asset</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Class</th>
              <th style={{ padding: "2px 3px", textAlign: "left" }}>Purchased</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Cost (৳)</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Life (yrs)</th>
              <th style={{ padding: "2px 3px", textAlign: "right" }}>Annual dep (৳)</th>
            </tr>
          </thead>
          <tbody>
            {assets.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: "3px 4px" }}>No capital upgrades in this period.</td></tr>
            ) : (
              assets.map((a) => (
                <tr key={a.id} style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "2px 3px" }}>{a.title}</td>
                  <td style={{ padding: "2px 3px" }}>{a.assetClass}</td>
                  <td style={{ padding: "2px 3px" }}>{a.date}</td>
                  <td style={{ padding: "2px 3px", textAlign: "right" }}>{a.amount.toLocaleString("en-GB")}</td>
                  <td style={{ padding: "2px 3px", textAlign: "right" }}>{a.usefulLife}</td>
                  <td style={{ padding: "2px 3px", textAlign: "right" }}>{(a.annualDep ?? 0).toLocaleString("en-GB")}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div style={{ marginTop: 14, borderTop: "1px solid #999", paddingTop: 5, fontSize: 9 }}>
          Generated by {pack.turfName} Admin Portal on {new Date(pack.generatedAt).toLocaleString("en-GB")} • Period {niceDate(pack.start)} → {niceDate(pack.end)} • EBITDA &amp; depreciation computed per CA rules (straight-line, prorated by days in period).
        </div>
      </div>

    </>
  );
}
