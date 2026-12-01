"use client";

// Financial dashboard — FC27 AUTHENTIC edition: flat navy poster hero
// with the big NPBT number, lean dark KPI tiles (label + number, zero
// explainer copy), a green "Next kick-off" radar strip and match-ticket
// rows (perforation cut-outs, score-sized amounts) for gate balances and
// recent bookings (PRD §5.3, §6.2). Chart language: green = money in,
// red/pink = money out, white = neutral gross, amber/blue = status chips.

import { useMemo, useState } from "react";
import { Loader2, Wallet, Goal, CalendarClock, Coins, Ticket, Clock3, CreditCard, UtensilsCrossed, CalendarDays, Radar as RadarIcon, ScatterChart as ScatterChartIcon, LayoutGrid, BarChart3 } from "lucide-react";
import { TIP } from "./owner/tip";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend, BarChart, Bar, type PieLabelRenderProps,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ScatterChart, Scatter, ZAxis, Treemap,
} from "recharts";
import { bdt, minToLabel, niceDate, PAYMENT_METHODS, PAYMENT_CHART_DARK } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";
import { useAsyncData, asyncData } from "@/state/use-async-data";

interface Metrics {
  start: string; end: string; label: string;
  bookingsCount: number;
  grossCollections: number; onlineCollections: number; venueCollections: number; pendingToCollect: number;
  gatewayFees: number; collectedTax: number; netBookingRevenue: number;
  runningExpenses: number; managingExpenses: number; upgradeExpenses: number; totalExpenses: number;
  ebitda: number; depreciation: number; netProfitBeforeTax: number; marginPct: number;
  expenseCount: number;
  daily: { day: string; revenue: number; expenses: number }[];
}
interface Dash {
  metrics: Metrics;
  recentBookings: { id: string; ref: string; date: string; guestName: string; status: string; channel: string; amountPaid: number; pendingBalance: number; paymentMethod: string; advanceOnly: boolean; slots: { startMin: number; durationMins: number }[] }[];
  pendingCollects: { id: string; ref: string; date: string; guestName: string; guestPhone: string; pendingBalance: number; slots: { startMin: number; durationMins: number }[] }[];
  gatewayFeePct: number; taxPct: number;
  canteen: { revenue: number; cost: number; profit: number; salesCount: number; marginPct: number };
  insights: {
    byHour: { hour: number; label: string; count: number; revenue: number }[];
    byWeekday: { dow: string; count: number; revenue: number }[];
    byMethod: { name: string; count: number; revenue: number }[];
    amounts: number[];
  };
}

const RANGES = [
  { id: "month", label: "This Month" },
  { id: "quarter", label: "Quarter" },
  { id: "fy", label: "Fiscal Year" },
] as const;

// expense mix slices match the category chips (Running=amber, Managing=blue
// status, Upgrade=green — the ledger's lime chip) — amber/blue live ONLY here
// and in chips
const EXPENSE_COLORS = ["#d2992a", "#3b82f6", "#07F468"];
const AXIS = "#A3A4A0";                  // FC27 ink-faint for chart axes (readability-bumped)
const GRID = "rgba(255,255,255,0.07)";   // hairline grid on dark panels
const POS = "#07F468";                   // money in — the one brand green
const NEG = "#e5484d";                   // money out

// percentage painted INSIDE each Cash-vs-Digital slice — ink chosen to
// contrast the slice colour it sits on (dark ink on the white/green slices).
// recharts drops custom labels at the outer edge, so the mid-ring point is
// computed from cx/cy + midAngle here.
function slicePct(p: PieLabelRenderProps) {
  const bg = (p.payload as { fill?: string } | undefined)?.fill ?? "";
  const ink = bg === "#07F468" || bg === "#E7E7E3" ? "#0C0C0C" : "#ffffff";
  // recharts polar angle: degrees, 0 = 3 o'clock, sweeping clockwise; screen
  // position is (cx + r·cosθ, cy − r·sinθ)
  const r = (Number(p.innerRadius ?? 0) + Number(p.outerRadius ?? 0)) / 2;
  const a = ((p.midAngle ?? 0) * Math.PI) / 180;
  const x = Number(p.cx ?? 0) + r * Math.cos(a);
  const y = Number(p.cy ?? 0) - r * Math.sin(a);
  return (
    <text x={x} y={y} fill={ink} fontSize={13.5} fontWeight={800} textAnchor="middle" dominantBaseline="central">
      {Math.round((p.percent ?? 0) * 100)}%
    </text>
  );
}

function dayLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}`;
}

// treemap tile — flat rounded block with the source name + taka amount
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

export default function DashboardPanel({ refreshTick }: { refreshTick: number }) {
  const [range, setRange] = useState<"month" | "quarter" | "fy">("month");
  // async data machine (src/state/use-async-data.ts) — loading→ready|error
  // with retry, replacing the old data|null + error-boolean pair
  const dash = useAsyncData<Dash>(async () => {
    const r = await ownerFetch(`/api/owner/dashboard?range=${range}`);
    if (!r.ok) throw new Error("Could not load dashboard");
    return (await r.json()) as Dash;
  }, [range, refreshTick]);
  const data = asyncData(dash.state);
  const failed = dash.state.phase === "error";

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        {failed ? (
          <>
            <p className="text-[13px] font-bold text-[#e5484d]">Could not load dashboard.</p>
            <button onClick={dash.reload} className="ad-btn ad-btn-ghost ad-btn-sm">Try again</button>
          </>
        ) : (
          <Loader2 className="h-7 w-7 animate-spin text-[#C2C2BE]" />
        )}
      </div>
    );
  }
  const m = data.metrics;
  const combinedProfit = m.netProfitBeforeTax + data.canteen.profit;

  // Lean tiles — the number is the interface. No explainer sub-lines.
  const kpis = [
    { label: "Gross Revenue", value: bdt(m.grossCollections), tone: undefined as string | undefined },
    { label: "Net Booking Revenue", value: bdt(m.netBookingRevenue), tone: undefined },
    { label: "Total Expenses", value: bdt(m.totalExpenses), tone: NEG },
    { label: "EBITDA", value: bdt(m.ebitda), tone: m.ebitda >= 0 ? POS : NEG },
    { label: "Net Profit Before Tax", value: bdt(m.netProfitBeforeTax), tone: m.netProfitBeforeTax >= 0 ? POS : NEG },
    { label: "Net Profit Margin", value: `${m.marginPct}%`, tone: m.marginPct >= 0 ? POS : NEG },
  ];

  const expenseMix = [
    { name: "Running (CoGS)", value: m.runningExpenses },
    { name: "Managing (OpEx)", value: m.managingExpenses },
    { name: "Upgrade (CapEx)", value: m.upgradeExpenses },
  ].filter((x) => x.value > 0);

  // deep analytics — collections treemap (booking methods + food corner)
  const tmData = [
    ...data.insights.byMethod.map((r) => ({
      name: PAYMENT_METHODS[r.name]?.label ?? r.name,
      size: r.revenue,
      fill: PAYMENT_CHART_DARK[r.name] ?? "#8C8D8A",
    })),
    ...(data.canteen.revenue > 0 ? [{ name: "Food corner", size: data.canteen.revenue, fill: "#07F468" }] : []),
  ].filter((x) => x.size > 0);

  // booking-value histogram — ৳500-wide bins
  const BIN = 500;
  const maxAmt = data.insights.amounts.reduce((a, b) => Math.max(a, b), 0);
  const binCount = Math.min(10, Math.max(1, Math.ceil(maxAmt / BIN) || 1));
  const hist = Array.from({ length: binCount }, (_, i) => ({
    name: `৳${(i * BIN).toLocaleString("en-IN")}–${((i + 1) * BIN).toLocaleString("en-IN")}`,
    count: 0,
  }));
  for (const a of data.insights.amounts) {
    hist[Math.min(binCount - 1, Math.floor(a / BIN))].count += 1;
  }
  const hourTick = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "pm" : "am"}`;

  // nearest upcoming kick-off — BST clock, same trick the schedule uses
  const todayBST = new Date(Date.now() + 360 * 60_000).toISOString().slice(0, 10);
  const kickoff = [...data.recentBookings.filter((b) => b.status !== "CANCELLED"), ...data.pendingCollects]
    .filter((b) => b.date >= todayBST)
    .sort((a, b) =>
      `${a.date}${String(a.slots[0]?.startMin ?? 0).padStart(4, "0")}`
        .localeCompare(`${b.date}${String(b.slots[0]?.startMin ?? 0).padStart(4, "0")}`),
    )[0];

  return (
    <div className="space-y-4">
      {/* ============ poster hero — the reference's big blue artwork card ============ */}
      <div className="ad-hero p-5 sm:p-7">
        <div aria-hidden className="ad-hero-lines" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="ad-eyebrow">{m.label} · {m.start} → {m.end}</div>
            <h2 className="fc-display uppercase text-white leading-[0.92] mt-2 text-[2rem] sm:text-[2.9rem]">
              Financial<br /><span className="inline-block sm:ml-14">health</span>
            </h2>
          </div>
          <div className="ad-seg-hero" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <button key={r.id} onClick={() => setRange(r.id)} className="ad-seg-btn" data-active={range === r.id}>{r.label}</button>
            ))}
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Combined NPBT</div>
            <div className="ad-display text-4xl sm:text-[3.4rem] mt-1 text-white">
              {bdt(combinedProfit)}
            </div>
          </div>
          <div className="flex flex-wrap gap-6">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Turf NPBT</div>
              <div className="text-lg font-extrabold mt-1 text-white">{bdt(m.netProfitBeforeTax)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Food profit</div>
              <div className="text-lg font-extrabold mt-1 text-[#97FCC1]">{bdt(data.canteen.profit)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Margin</div>
              <div className="text-lg font-extrabold mt-1 text-white">{m.marginPct}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* ============ KPI tiles — number only ============ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="ad-kpi">
            <div className="ad-kpi-label">{k.label}</div>
            <div className="ad-kpi-value" style={k.tone ? { color: k.tone } : undefined}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* ============ Next kick-off radar — lime strip ============ */}
      <div className="ad-limecard p-4">
        <div className="flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-[4px] bg-[#131313] grid place-items-center text-[#07F468] shrink-0">
              <Goal className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0C0C0C]/60">Next kick-off</div>
              {kickoff ? (
                <>
                  <div className="fc-display text-xl leading-tight text-[#0C0C0C] mt-0.5">
                    {minToLabel(kickoff.slots[0]?.startMin ?? 0, kickoff.slots[kickoff.slots.length - 1]?.durationMins ?? 60)}
                  </div>
                  <div className="text-[12px] font-bold text-[#0C0C0C]/70 truncate">
                    {niceDate(kickoff.date)} · {kickoff.guestName} · {kickoff.slots.length} slot{kickoff.slots.length > 1 ? "s" : ""}
                  </div>
                </>
              ) : (
                <div className="text-sm font-extrabold text-[#0C0C0C] mt-1">No kick-offs on the board — walk-ins welcome.</div>
              )}
            </div>
          </div>
          {kickoff && (
            <span className={`inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider shrink-0 ${
              kickoff.date === todayBST ? "bg-[#f02475] text-white" : "bg-[#131313] text-white"
            }`}>
              <CalendarClock className="h-3.5 w-3.5" /> {kickoff.date === todayBST ? "Today" : "Upcoming"}
            </span>
          )}
        </div>
      </div>

      {/* ============ Cash vs Digital — pie with amounts & percentages ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><Wallet className="h-4 w-4 text-[#C2C2BE]" /> Cash vs Digital split</h3>
          {m.grossCollections <= 0 ? (
            <div className="h-56 flex items-center justify-center text-[13px] text-[#A3A4A0]">No collections in this period</div>
          ) : (
            <div className="mt-2 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-center gap-2">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Digital", value: m.onlineCollections, fill: "#E7E7E3" },
                        { name: "Cash at venue", value: m.venueCollections, fill: "#07F468" },
                      ]}
                      dataKey="value" nameKey="name"
                      outerRadius="94%" innerRadius="46%"
                      stroke="#0C0C0C" strokeWidth={2}
                      label={slicePct} labelLine={false}
                    >
                      <Cell fill="#E7E7E3" />
                      <Cell fill="#07F468" />
                    </Pie>
                    <Tooltip formatter={(v, n) => [`${bdt(Number(v))} · ${Math.round((Number(v) / m.grossCollections) * 100)}%`, String(n)]} {...TIP} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 pr-1">
                {[
                  { name: "Digital settlements", sub: "bKash / Nagad / Card", v: m.onlineCollections, dot: "#E7E7E3" },
                  { name: "Cash at venue", sub: "Cash / POS counter", v: m.venueCollections, dot: "#07F468" },
                ].map((row) => {
                  const pct = Math.round((row.v / m.grossCollections) * 100);
                  return (
                    <div key={row.name} className="flex items-start gap-2.5">
                      <span className="mt-1 h-3 w-3 rounded-full shrink-0" style={{ background: row.dot }} />
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#E7E7E3] leading-tight">{row.name}</div>
                        <div className="text-[11px] font-semibold text-[#A3A4A0]">{row.sub}</div>
                        <div className="text-sm font-extrabold text-[#E7E7E3] mt-0.5">{bdt(row.v)} <span className="text-[12px] font-bold text-[#C2C2BE]">· {pct}%</span></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd">Revenue reconciliation</h3>
          <table className="w-full text-[13px] mt-2">
            <tbody>
              {[
                ["Gross collections", m.grossCollections, false],
                ["Online settlements", m.onlineCollections, false],
                ["Venue collections (cash-in-hand)", m.venueCollections, false],
                [`Payment gateway commission (${data.gatewayFeePct}%)`, -m.gatewayFees, true],
                [`Collected tax (VAT ${data.taxPct}% incl.)`, -m.collectedTax, true],
                ["Net booking revenue", m.netBookingRevenue, false],
                ["Pending balances at venue", m.pendingToCollect, false],
              ].map(([label, val], i, arr) => (
                <tr key={i} className={i === arr.length - 3 ? "border-t-2 border-[#2E2E2E] font-bold" : "border-b border-[#131313]"}>
                  <td className="py-2 text-[#C2C2BE]">{label as string}</td>
                  <td className={`py-2 text-right font-mono font-semibold ${(val as number) < 0 ? "text-[#e5484d]" : "text-[#E7E7E3]"}`}>{bdt(val as number)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-[#A3A4A0] mt-2">Digital payouts reconcile against gateway settlements; cash against the venue cash-in-hand ledger.</p>
        </div>
      </div>

      {/* ============ Charts ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="ad-card p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="ad-card-hd">Revenue vs expenses — day by day</h3>
            <span className="ad-chip ad-chip-white">{m.start} → {m.end}</span>
          </div>
          <div className="h-64 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={m.daily.map((x) => ({ ...x, name: dayLabel(x.day) }))} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0ab751" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#0ab751" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} minTickGap={28} />
                <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                <Tooltip
                  formatter={(v, n) => [bdt(Number(v)), String(n)]}
                  {...TIP}
                  cursor={{ stroke: "rgba(255,255,255,0.35)", strokeDasharray: "4 4" }}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0ab751" strokeWidth={2.5} fill="url(#revFill)" dot={false} activeDot={{ r: 4 }} />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#f02475" strokeWidth={2} fillOpacity={0} strokeDasharray="6 4" dot={false} activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex items-center gap-4 text-[12px] font-bold text-[#C2C2BE]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#0ab751]" /> Revenue</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[#f02475]" /> Expenses</span>
          </div>
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd">Expense mix ({m.expenseCount} entries)</h3>
          <div className="h-64 mt-2">
            {expenseMix.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No expenses in this period</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expenseMix} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="80%" paddingAngle={3} stroke="#0C0C0C">
                    {expenseMix.map((_, i) => <Cell key={i} fill={EXPENSE_COLORS[i % EXPENSE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => bdt(Number(v))} {...TIP} />
                  <Legend wrapperStyle={{ fontSize: 11.5 }} formatter={(value) => <span style={{ color: "#C2C2BE" }}>{value}</span>} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ============ Demand insights — prime time + payment methods ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="ad-card p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="ad-card-hd flex items-center gap-2"><Clock3 className="h-4 w-4 text-[#C2C2BE]" /> Prime time — slots booked by hour</h3>
            <span className="ad-chip ad-chip-white">{m.bookingsCount} bookings</span>
          </div>
          <div className="h-60 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.insights.byHour} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                <XAxis dataKey="label" tick={{ fontSize: 11.5, fill: AXIS }} stroke={AXIS} tickLine={false} interval={1} />
                <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} allowDecimals={false} width={40} />
                <Tooltip
                  formatter={(v, n, p) => [n === "Slots" ? `${v}` : bdt(Number(v)), String(n)]}
                  {...TIP}
                  cursor={{ fill: "rgba(7,244,104,0.12)" }}
                />
                <Bar dataKey="count" name="Slots" fill="#07F468" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] font-semibold text-[#A3A4A0] mt-1">Hover a bar for the revenue that hour collected in this period.</p>
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><CreditCard className="h-4 w-4 text-[#C2C2BE]" /> How guests pay</h3>
          <div className="h-60 mt-2">
            {data.insights.byMethod.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No confirmed bookings yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.insights.byMethod.map((r) => ({ ...r, fill: PAYMENT_CHART_DARK[r.name] ?? "#8C8D8A", label: PAYMENT_METHODS[r.name]?.label ?? r.name }))}
                    dataKey="revenue" nameKey="label"
                    innerRadius="52%" outerRadius="82%" paddingAngle={3} stroke="#0C0C0C"
                  >
                    {data.insights.byMethod.map((r) => <Cell key={r.name} fill={PAYMENT_CHART_DARK[r.name] ?? "#8C8D8A"} />)}
                  </Pie>
                  <Tooltip formatter={(v, n, p) => [`${bdt(Number(v))} · ${p.payload.count} bookings`, String(n)]} {...TIP} />
                  <Legend wrapperStyle={{ fontSize: 11.5 }} formatter={(value) => <span style={{ color: "#C2C2BE" }}>{value}</span>} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ============ Weekday rhythm + Food corner P&L ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#C2C2BE]" /> Revenue by weekday</h3>
          <div className="h-56 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.insights.byWeekday} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                <XAxis dataKey="dow" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                <Tooltip formatter={(v, n, p) => [`${bdt(Number(v))} · ${p.payload.count} bookings`, String(n)]} {...TIP} cursor={{ fill: "rgba(7,244,104,0.10)" }} />
                <Bar dataKey="revenue" name="Revenue" fill="#07F468" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><UtensilsCrossed className="h-4 w-4 text-[#C2C2BE]" /> Food corner P&amp;L</h3>
          <div className="h-56 mt-2">
            {data.canteen.revenue <= 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No canteen sales in this period</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { name: "Sales", value: data.canteen.revenue, fill: "#E7E7E3" },
                    { name: "Cost", value: data.canteen.cost, fill: "#e5484d" },
                    { name: "Profit", value: data.canteen.profit, fill: "#07F468" },
                  ]}
                  margin={{ top: 12, right: 8, left: -8, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                  <Tooltip formatter={(v) => [bdt(Number(v)), "Amount"]} {...TIP} cursor={{ fill: "rgba(7,244,104,0.12)" }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="text-[11px] font-semibold text-[#A3A4A0] mt-1">{data.canteen.salesCount} sales · margin {data.canteen.marginPct}%</p>
        </div>
      </div>

      {/* ============ Deep analytics — radar / scatter / treemap / histogram ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><RadarIcon className="h-4 w-4 text-[#C2C2BE]" /> Weekday shape — revenue radar</h3>
          <div className="h-64 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={data.insights.byWeekday} outerRadius="74%">
                <PolarGrid stroke="rgba(255,255,255,0.14)" />
                <PolarAngleAxis dataKey="dow" tick={{ fontSize: 12, fill: AXIS }} />
                <PolarRadiusAxis tick={false} axisLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)} width={34} />
                <Radar dataKey="revenue" name="Revenue" stroke="#07F468" fill="#07F468" fillOpacity={0.22} strokeWidth={2.5} dot={{ r: 3, fill: "#07F468", strokeWidth: 0 }} />
                <Tooltip formatter={(v, n, p) => [`${bdt(Number(v))} · ${p.payload.count} bookings`, String(n)]} {...TIP} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><ScatterChartIcon className="h-4 w-4 text-[#C2C2BE]" /> Kick-off hour vs revenue — bubble = slots sold</h3>
          <div className="h-64 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 16, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                <XAxis type="number" dataKey="hour" domain={[6, 23]} ticks={[6, 9, 12, 15, 18, 21, 23]} tickFormatter={hourTick} tick={{ fontSize: 11.5, fill: AXIS }} stroke={AXIS} tickLine={false} />
                <YAxis type="number" dataKey="revenue" tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} tickFormatter={(v: number) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} width={52} />
                <ZAxis type="number" dataKey="count" range={[40, 340] } />
                <Tooltip
                  // the scatter payload carries one entry per axis (hour /
                  // revenue / count) — give each its own readable label
                  // instead of painting the raw hour as a fake "Revenue"
                  formatter={(v, n) => [
                    n === "count" ? `${v} slots` : n === "hour" ? hourTick(Number(v)) : bdt(Number(v)),
                    n === "count" ? "Slots sold" : n === "hour" ? "Kick-off" : "Revenue",
                  ]}
                  labelFormatter={() => ""}
                  {...TIP}
                  cursor={{ strokeDasharray: "4 4", stroke: "rgba(255,255,255,0.35)" }}
                />
                <Scatter data={data.insights.byHour} fill="#07F468" fillOpacity={0.85} stroke="#0C0C0C" strokeWidth={1} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><LayoutGrid className="h-4 w-4 text-[#C2C2BE]" /> Where the money sits — collections treemap</h3>
          <div className="h-64 mt-2">
            {tmData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No collections in this period</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <Treemap data={tmData} dataKey="size" stroke="rgba(255,255,255,0.14)" isAnimationActive={false} content={<TmCell />}>
                  {/* recharts picks the Tooltip child up via findChildByType —
                      without it the treemap paints recharts' unstyled default */}
                  <Tooltip
                    formatter={(v) => [bdt(Number(v)), "Collected"]}
                    {...TIP}
                  />
                </Treemap>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-2"><BarChart3 className="h-4 w-4 text-[#C2C2BE]" /> Booking values — histogram (৳500 bins)</h3>
          <div className="h-64 mt-2">
            {data.insights.amounts.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#A3A4A0]">No confirmed bookings yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hist} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: AXIS }} stroke={AXIS} tickLine={false} interval={0} angle={-24} textAnchor="end" height={44} />
                  <YAxis tick={{ fontSize: 12, fill: AXIS }} stroke={AXIS} tickLine={false} allowDecimals={false} width={40} />
                  <Tooltip formatter={(v) => [`${v}`, "Bookings"]} {...TIP} cursor={{ fill: "rgba(7,244,104,0.10)" }} />
                  <Bar dataKey="count" name="Bookings" fill="#07F468" radius={[4, 4, 0, 0]} maxBarSize={46} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ============ Gate balances + recent bookings — match tickets ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="ad-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="ad-card-hd flex items-center gap-2"><Coins className="h-4 w-4 text-[#e3c078]" /> Balance to collect at venue</h3>
            <span className="ad-chip ad-chip-amber">{data.pendingCollects.length}</span>
          </div>
          <div className="max-h-72 overflow-y-auto ad-scroll space-y-2.5 mt-3">
            {data.pendingCollects.length === 0 && <p className="text-[13px] text-[#A3A4A0]">All balances settled.</p>}
            {data.pendingCollects.map((b) => (
              <div key={b.id} className="ad-ticket">
                <div className="ad-ticket-main">
                  <div className="ad-ticket-name">{b.guestName}</div>
                  <div className="ad-ticket-meta">
                    {niceDate(b.date)} · {minToLabel(b.slots[0].startMin, b.slots[b.slots.length - 1].durationMins)}
                  </div>
                  <div className="ad-ticket-meta ad-ticket-mono">{b.ref} · {b.guestPhone}</div>
                </div>
                <span className="ad-ticket-perf" aria-hidden="true" />
                <div className="ad-ticket-score">
                  <div className="ad-ticket-amt">{bdt(b.pendingBalance)}</div>
                  <span className="ad-chip ad-chip-pink">at gate</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ad-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="ad-card-hd flex items-center gap-2"><Ticket className="h-4 w-4 text-[#C2C2BE]" /> Recent bookings</h3>
            <span className="ad-chip ad-chip-white">{data.recentBookings.length}</span>
          </div>
          <div className="max-h-72 overflow-y-auto ad-scroll space-y-2.5 mt-3">
            {data.recentBookings.map((b) => (
              <div key={b.id} className="ad-ticket">
                <div className="ad-ticket-main">
                  <div className="ad-ticket-name">
                    {b.guestName}
                    {b.status === "CANCELLED" && <span className="ad-chip ad-chip-white ml-1.5">cancelled</span>}
                  </div>
                  <div className="ad-ticket-meta">
                    {niceDate(b.date)} · {minToLabel(b.slots[0]?.startMin ?? 0, b.slots[b.slots.length - 1]?.durationMins ?? 60)}
                  </div>
                  <div className="ad-ticket-meta ad-ticket-mono">{b.ref}</div>
                </div>
                <span className="ad-ticket-perf" aria-hidden="true" />
                <div className="ad-ticket-score">
                  <div className="ad-ticket-amt">{bdt(b.amountPaid)}</div>
                  <span className="ad-chip ad-chip-lime">{b.paymentMethod || "—"}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
