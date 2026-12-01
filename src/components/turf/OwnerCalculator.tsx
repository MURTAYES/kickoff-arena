"use client";

// Full venue profit calculator — control-room edition: rent, salaries,
// utilities, maintenance, marketing, other costs × expected occupancy and
// average slot price → monthly cost, revenue, profit, margin and break-even
// slots per day. Compares your plan against the ACTUAL P&L pulled from the ledger.

import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calculator, Building2, Users, Zap, Droplets, Wifi, Wrench, Megaphone, MoreHorizontal, Goal, RefreshCcw, UtensilsCrossed } from "lucide-react";
import { bdt } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";

interface Metrics {
  grossCollections: number; netBookingRevenue: number; totalExpenses: number;
  ebitda: number; netProfitBeforeTax: number; marginPct: number; bookingsCount: number;
}

const DEFAULTS = {
  rent: 55000,
  salaries: 28000,
  electricity: 30000,
  water: 3000,
  internet: 3500,
  maintenance: 6000,
  marketing: 5000,
  other: 4000,
  bookingsPerDay: 10,
  avgPrice: 1600,
  canteenProfitDay: 0,
};

const FIELDS = [
  { key: "rent", label: "Venue rent / lease", icon: Building2, hint: "Monthly land or premises lease" },
  { key: "salaries", label: "Staff salaries", icon: Users, hint: "Groundskeeper, caretaker, security" },
  { key: "electricity", label: "Electricity (floodlights)", icon: Zap, hint: "DESCO bill — biggest utility" },
  { key: "water", label: "Water & WASA", icon: Droplets, hint: "Sprinklers, cleaning, pantry" },
  { key: "internet", label: "Internet + booking platform", icon: Wifi, hint: "ISP + SaaS subscriptions" },
  { key: "maintenance", label: "Turf maintenance", icon: Wrench, hint: "Infill top-up, nets, grooming" },
  { key: "marketing", label: "Marketing & promo", icon: Megaphone, hint: "Facebook ads, sponsor banners" },
  { key: "other", label: "Other / misc", icon: MoreHorizontal, hint: "Accounts, transport, surprise costs" },
] as const;

export default function CalculatorPanel({ refreshTick }: { refreshTick: number }) {
  const [vals, setVals] = useState({ ...DEFAULTS });
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [canteenActual, setCanteenActual] = useState(0);

  useEffect(() => {
    ownerFetch("/api/owner/dashboard?range=month")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setMetrics(d.metrics))
      .catch(() => {});
  }, [refreshTick]);

  useEffect(() => {
    ownerFetch("/api/owner/canteen")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const p = d?.last30?.profit ?? 0;
        const perDay = Math.round(p / 30);
        setCanteenActual(perDay);
        setVals((v) => (v.canteenProfitDay === 0 ? { ...v, canteenProfitDay: perDay } : v));
      })
      .catch(() => {});
  }, [refreshTick]);

  const set = (key: keyof typeof DEFAULTS, value: string) =>
    setVals((v) => ({ ...v, [key]: Math.max(0, Number(value) || 0) }));

  const calc = useMemo(() => {
    const fixed = vals.rent + vals.salaries + vals.electricity + vals.water + vals.internet + vals.maintenance + vals.marketing + vals.other;
    const daysInMonth = 30;
    const turfRevenue = vals.bookingsPerDay * vals.avgPrice * daysInMonth;
    const canteenRevenue = vals.canteenProfitDay * daysInMonth; // entered as net profit/day
    const totalRevenue = turfRevenue + canteenRevenue;
    const profit = totalRevenue - fixed;
    const marginPct = totalRevenue > 0 ? Math.round((profit / totalRevenue) * 100) : 0;
    const perDayCost = Math.round(fixed / daysInMonth);
    const breakEvenSlots = vals.avgPrice > 0 ? Math.ceil((fixed / daysInMonth) / vals.avgPrice) : 0;
    const costShare = totalRevenue > 0 ? Math.min(100, Math.round((fixed / totalRevenue) * 100)) : 100;
    return { fixed, turfRevenue, canteenRevenue, totalRevenue, profit, marginPct, perDayCost, breakEvenSlots, costShare, daysInMonth };
  }, [vals]);

  return (
    <div className="space-y-4">
      {/* poster hero — season planning on the night-turf photo */}
      <div className="ad-hero relative overflow-hidden">
        <div className="relative z-[1] p-5 sm:p-7 lg:pr-[330px]">
          <div aria-hidden className="ad-hero-lines" />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="ad-eyebrow">Profit calculator · what-if planner</div>
              <h2 className="fc-display uppercase text-white leading-[0.92] mt-2 text-[2rem] sm:text-[2.7rem]">
                Plan the<br /><span className="inline-block sm:ml-12">season</span>
              </h2>
              <p className="mt-2 max-w-md text-[13px] font-semibold text-[#C2C2BE]">
                Rent, salaries, utilities and slot price in one sheet — profit, margin and break-even recompute as you type.
              </p>
            </div>
            <button onClick={() => setVals({ ...DEFAULTS })} className="ad-seg-btn shrink-0 border border-[rgba(255,255,255,0.25)] text-white/85 hover:text-white">
              <RefreshCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>
        <div className="ad-hero-wing hidden md:block w-[310px]">
          <img src="/turf-night.png" alt="" width={1344} height={768} />
          <div className="ad-hero-wing-fade" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
        {/* inputs */}
        <div className="space-y-3">
          <div className="ad-card p-4">
            <h3 className="ad-card-hd mb-3">Monthly fixed costs (৳)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <Label htmlFor={`c-${f.key}`} className="ad-label flex items-center gap-1.5">
                    <f.icon className="h-3.5 w-3.5 text-[#A3A4A0]" /> {f.label}
                  </Label>
                  <Input
                    id={`c-${f.key}`}
                    value={String(vals[f.key])}
                    onChange={(e) => set(f.key, e.target.value)}
                    inputMode="numeric"
                    className="ad-input mt-1"
                  />
                  <p className="text-[11px] font-semibold text-[#A3A4A0] mt-0.5">{f.hint}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-[#262626] flex items-center justify-between">
              <span className="text-sm font-black text-[#E7E7E3]">Total fixed cost / month</span>
              <span className="text-xl font-black text-[#e5484d]">{bdt(calc.fixed)}</span>
            </div>
          </div>

          <div className="ad-card p-4">
            <h3 className="ad-card-hd mb-3">Expected revenue drivers</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="c-bpd" className="ad-label flex items-center gap-1.5"><Goal className="h-3.5 w-3.5 text-[#A3A4A0]" /> Slots sold / day</Label>
                <Input id="c-bpd" value={String(vals.bookingsPerDay)} onChange={(e) => set("bookingsPerDay", e.target.value)} inputMode="numeric" className="ad-input mt-1" />
              </div>
              <div>
                <Label htmlFor="c-avg" className="ad-label flex items-center gap-1.5"><Calculator className="h-3.5 w-3.5 text-[#A3A4A0]" /> Avg price / slot ৳</Label>
                <Input id="c-avg" value={String(vals.avgPrice)} onChange={(e) => set("avgPrice", e.target.value)} inputMode="numeric" className="ad-input mt-1" />
              </div>
              <div>
                <Label htmlFor="c-can" className="ad-label flex items-center gap-1.5"><UtensilsCrossed className="h-3.5 w-3.5 text-[#A3A4A0]" /> Food corner profit / day</Label>
                <Input id="c-can" value={String(vals.canteenProfitDay)} onChange={(e) => set("canteenProfitDay", e.target.value)} inputMode="numeric" className="ad-input mt-1" />
                <p className="text-[11px] font-semibold text-[#A3A4A0] mt-0.5">prefilled from actual POS data{canteenActual ? ` (৳${canteenActual}/day)` : ""}</p>
              </div>
            </div>
          </div>
        </div>

        {/* results */}
        <div className="lg:sticky lg:top-32 space-y-3">
          <div className="ad-hero p-5">
            <div aria-hidden className="ad-hero-lines" />
            <div className="relative">
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-white/70">Projected monthly profit</div>
              <div className={`fc-display text-4xl mt-1 ${calc.profit >= 0 ? "text-white" : "text-[#ff8ab8]"}`}>
                {bdt(calc.profit)}
              </div>
              <div className="text-[11px] font-bold text-white/75 mt-1">{calc.marginPct}% margin on {bdt(calc.totalRevenue)} revenue</div>

              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-[13px] font-bold text-white/80"><span>Turf revenue ({vals.bookingsPerDay}/day × {bdt(vals.avgPrice)})</span><span className="font-black text-white">{bdt(calc.turfRevenue)}</span></div>
                <div className="flex justify-between text-[13px] font-bold text-white/80"><span>Food corner profit ({bdt(vals.canteenProfitDay)}/day)</span><span className="font-black text-white">{bdt(calc.canteenRevenue)}</span></div>
                <div className="flex justify-between text-[13px] font-bold text-white/80"><span>Fixed costs</span><span className="font-black text-[#ff8ab8]">− {bdt(calc.fixed)}</span></div>
              </div>

              {/* cost vs profit bar */}
              <div className="mt-4">
                <div className="h-3 rounded-[3px] overflow-hidden bg-white/25 flex">
                  <div className="h-full bg-[#e5484d]" style={{ width: `${calc.costShare}%` }} />
                  <div className="h-full bg-[#07F468]" style={{ width: `${100 - calc.costShare}%` }} />
                </div>
                <div className="flex justify-between mt-1 text-[11px] font-bold text-white/75">
                  <span>costs {calc.costShare}%</span><span>profit {100 - calc.costShare}%</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-[4px] bg-[#0C0C0C]/70 border border-[#262626] p-3">
                  <div className="text-[10.5px] font-black uppercase tracking-wider text-[#C2C2BE]">Break-even</div>
                  <div className="text-lg font-black text-white">{calc.breakEvenSlots} slots<span className="text-[11px] font-bold text-[#C2C2BE]">/day</span></div>
                </div>
                <div className="rounded-[4px] bg-[#0C0C0C]/70 border border-[#262626] p-3">
                  <div className="text-[10.5px] font-black uppercase tracking-wider text-[#C2C2BE]">Cost per day</div>
                  <div className="text-lg font-black text-white">{bdt(calc.perDayCost)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* actuals comparison */}
          {metrics && (
            <div className="ad-card p-4">
              <h3 className="ad-card-hd flex items-center gap-1.5"><Goal className="h-4 w-4 text-[#C2C2BE]" /> Actual — this month</h3>
              <div className="mt-2 space-y-1.5 text-[13px] font-bold">
                <div className="flex justify-between"><span className="text-[#C2C2BE]">Collected ({metrics.bookingsCount} bookings)</span><span className="font-black text-[#E7E7E3]">{bdt(metrics.grossCollections)}</span></div>
                <div className="flex justify-between"><span className="text-[#C2C2BE]">Net revenue (after VAT)</span><span className="font-black text-[#E7E7E3]">{bdt(metrics.netBookingRevenue)}</span></div>
                <div className="flex justify-between"><span className="text-[#C2C2BE]">Expenses booked</span><span className="font-black text-[#e5484d]">− {bdt(metrics.totalExpenses)}</span></div>
                <div className="flex justify-between pt-1.5 border-t border-[#262626]"><span className="font-black text-[#E7E7E3]">Net profit before tax</span><span className={`font-black ${metrics.netProfitBeforeTax >= 0 ? "text-[#07F468]" : "text-[#e5484d]"}`}>{bdt(metrics.netProfitBeforeTax)}</span></div>
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[#A3A4A0]">
                Actuals come from the real ledger (bookings + expenses + food corner). Use the calculator to test “what if rent rises” or “what if I sell 4 more slots a day”.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
