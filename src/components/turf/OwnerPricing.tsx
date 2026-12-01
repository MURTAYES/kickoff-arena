"use client";

// Pricing control room — reference-language edition: blue poster hero for the
// engine formula, weekday rules on a white card, the live multiplier
// inspector, and navy cheat panels that echo the dashboard's match cards.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save, CloudRain, Sun, Thermometer, TrendingUp, TrendingDown, Pin, Sparkles, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { bdt, minToLabel } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";
import type { SlotStatus } from "@/lib/state";

interface SlotConfigRow {
  dayOfWeek: number; openHour: number; closeHour: number;
  basePrice: number; floorPrice: number; ceilingPrice: number; slotMins: number;
}
interface PricedSlot {
  startMin: number; label: string; basePrice: number; price: number;
  status: SlotStatus;
  badge: { type: "discount" | "surge"; label: string; pct: number } | null;
  multipliers: { time: number; demand: number; lead: number; weather: number; temp: number; season: number };
}
interface Weather { rainProb: number; tempC: number; condition: string }

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 25 }, (_, i) => i);

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

export default function PricingPanel({ refreshTick }: { refreshTick: number }) {
  const today = new Date(Date.now() + 360 * 60_000).toISOString().slice(0, 10);
  const [configs, setConfigs] = useState<SlotConfigRow[]>([]);

  // ── save machine (src/state registry, machine #5): clean → dirty → saving
  // → clean. dirtyRef mirrors the phase for the async loader (a refetch that
  // lands while dirty must NOT overwrite unsaved edits — previously a
  // refreshTick bump from another panel silently wiped the pricing table).
  const [savePhase, setSavePhase] = useState<"clean" | "dirty" | "saving">("clean");
  const dirtyRef = useRef(false);
  const dirty = savePhase === "dirty";
  const saving = savePhase === "saving";

  const [inspectDate, setInspectDate] = useState(today);
  const [slots, setSlots] = useState<PricedSlot[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(true);

  const loadConfigs = useCallback(() => {
    ownerFetch("/api/owner/slotconfig")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        // the machine guard: unsaved edits always win over a re-read
        if (dirtyRef.current) return;
        setConfigs((d.configs ?? []) as SlotConfigRow[]);
      })
      .catch(() => toast.error("Could not load slot config"));
  }, []);

  useEffect(loadConfigs, [loadConfigs, refreshTick]);

  useEffect(() => {
    setLoadingSlots(true);
    fetch(`/api/availability?date=${inspectDate}&duration=60`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setSlots(d.slots ?? []);
        setWeather(d.weather ?? null);
      })
      .catch(() => toast.error("Could not load pricing for that date"))
      .finally(() => setLoadingSlots(false));
  }, [inspectDate]);

  const patch = (dow: number, field: keyof SlotConfigRow, value: number) => {
    setConfigs((cs) => cs.map((c) => (c.dayOfWeek === dow ? { ...c, [field]: value } : c)));
    dirtyRef.current = true;
    setSavePhase("dirty");
  };

  const save = async () => {
    setSavePhase("saving");
    try {
      const r = await ownerFetch("/api/owner/slotconfig", {
        method: "PUT",
        body: JSON.stringify({ rows: configs }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Invalid configuration");
        return;
      }
      toast.success("Pricing rules saved", { description: "Guest calendar re-priced instantly." });
      dirtyRef.current = false;
      setSavePhase("clean");
      loadConfigs();
    } finally {
      // failed save lands back on "dirty" (edits are still unsaved)
      setSavePhase((p) => (p === "saving" ? (dirtyRef.current ? "dirty" : "clean") : p));
    }
  };

  const peak = useMemo(() => {
    const avail = slots.filter((s) => s.status === "available");
    if (!avail.length) return null;
    return {
      min: avail.reduce((a, b) => (a.price < b.price ? a : b)),
      max: avail.reduce((a, b) => (a.price > b.price ? a : b)),
    };
  }, [slots]);

  const [y, m, d] = inspectDate.split("-").map(Number);
  const inspectDow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

  return (
    <div className="space-y-4">
      {/* ============ poster hero — blue scoreboard card, same family as the dashboard ============ */}
      <div className="ad-hero p-5 sm:p-7">
        <div aria-hidden className="ad-hero-lines" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="ad-eyebrow">Slot rules · multiplier audit · price pins</div>
            <h2 className="fc-display uppercase text-white leading-[0.92] mt-2 text-[2rem] sm:text-[2.9rem]">
              Pricing<br /><span className="inline-block sm:ml-14">engine</span>
            </h2>
            <p className="mt-3 text-[12.5px] sm:text-[13px] font-mono font-bold text-[#97FCC1] leading-relaxed">
              P = base × M<sub>time</sub> × M<sub>demand</sub> × M<sub>lead</sub> × M<sub>rain</sub> × M<sub>temp</sub> × M<sub>season</sub>
              <span className="text-white/70"> — clamped to your floor &amp; ceiling</span>
            </p>
          </div>
          {weather && (
            <div className="flex flex-col gap-2 items-stretch sm:items-end">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-white/15 px-3 py-1.5 text-[12px] font-extrabold text-white w-fit">
                {weather.rainProb > 40 ? <CloudRain className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                {weather.condition} · {weather.rainProb}% rain
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-white/15 px-3 py-1.5 text-[12px] font-extrabold text-white w-fit sm:self-end">
                <Thermometer className="h-3.5 w-3.5" /> {weather.tempC}°C — {weather.tempC >= 33 ? "heat discount on" : "comfort zone"}
              </span>
              {peak && (
                <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-white/15 px-3 py-1.5 text-[12px] font-extrabold text-white w-fit sm:self-end">
                  <TrendingDown className="h-3.5 w-3.5" /> {bdt(peak.min.price)} low · <TrendingUp className="h-3.5 w-3.5 ml-1" /> {bdt(peak.max.price)} high
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ============ per-weekday rules ============ */}
      <div className="ad-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#262626] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="ad-kpi-icon !w-8 !h-8 !rounded-[4px]"><SlidersHorizontal className="h-4 w-4" /></span>
            <div className="min-w-0">
              <h3 className="ad-card-hd">Slot rules per weekday</h3>
              <p className="text-[12px] font-semibold text-[#A3A4A0]">Operating hours, base rate and the floor/ceiling clamp. Fri–Sun are the Bangladeshi weekend rush.</p>
            </div>
          </div>
          {dirty ? (
            <button onClick={save} disabled={saving} className="ad-btn ad-btn-pink ad-btn-sm">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save rules
            </button>
          ) : (
            <span className="ad-chip ad-chip-lime">auto-saved</span>
          )}
        </div>
        <div className="overflow-x-auto ad-scroll">
          <table className="ad-table min-w-[760px]">
            <thead>
              <tr>
                <th className="text-left">Day</th>
                <th>Opens</th>
                <th>Closes</th>
                <th>Base ৳/slot</th>
                <th>Floor ৳</th>
                <th>Ceiling ৳</th>
                <th>Slots/day</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((c) => {
                const isWeekendRush = [5, 6, 0].includes(c.dayOfWeek);
                return (
                  <tr key={c.dayOfWeek}>
                    <td className="px-3">
                      <span className="inline-flex items-center gap-1.5 font-black text-[#E7E7E3] whitespace-nowrap">
                        {DAYS[c.dayOfWeek]}
                        {isWeekendRush && <span className="ad-chip ad-chip-lime !px-1.5 !py-0.5">rush</span>}
                      </span>
                    </td>
                    <td className="text-center">
                      <select
                        aria-label={`${DAYS[c.dayOfWeek]} opening hour`}
                        value={c.openHour}
                        onChange={(e) => patch(c.dayOfWeek, "openHour", Number(e.target.value))}
                        className="ad-select px-1.5 py-1 font-bold text-[13px]"
                      >
                        {HOURS.slice(0, 24).map((h) => <option key={h} value={h}>{h}:00</option>)}
                      </select>
                    </td>
                    <td className="text-center">
                      <select
                        aria-label={`${DAYS[c.dayOfWeek]} closing hour`}
                        value={c.closeHour}
                        onChange={(e) => patch(c.dayOfWeek, "closeHour", Number(e.target.value))}
                        className="ad-select px-1.5 py-1 font-bold text-[13px]"
                      >
                        {HOURS.slice(1).map((h) => <option key={h} value={h}>{h}:00</option>)}
                      </select>
                    </td>
                    <td className="text-center">
                      <Input
                        aria-label={`${DAYS[c.dayOfWeek]} base price`}
                        value={String(c.basePrice)}
                        onChange={(e) => patch(c.dayOfWeek, "basePrice", Number(e.target.value) || 0)}
                        inputMode="numeric"
                        className="ad-input w-20 h-8 text-[13px]"
                      />
                    </td>
                    <td className="text-center">
                      <Input
                        aria-label={`${DAYS[c.dayOfWeek]} floor price`}
                        value={String(c.floorPrice)}
                        onChange={(e) => patch(c.dayOfWeek, "floorPrice", Number(e.target.value) || 0)}
                        inputMode="numeric"
                        className="ad-input w-20 h-8 text-[13px]"
                      />
                    </td>
                    <td className="text-center">
                      <Input
                        aria-label={`${DAYS[c.dayOfWeek]} ceiling price`}
                        value={String(c.ceilingPrice)}
                        onChange={(e) => patch(c.dayOfWeek, "ceilingPrice", Number(e.target.value) || 0)}
                        inputMode="numeric"
                        className="ad-input w-20 h-8 text-[13px]"
                      />
                    </td>
                    <td className="text-center font-black text-[#07F468]">{c.closeHour - c.openHour}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============ live inspector ============ */}
      <div className="ad-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#262626] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="ad-kpi-icon !w-8 !h-8 !rounded-[4px]"><Sparkles className="h-4 w-4" /></span>
            <div className="min-w-0">
              <h3 className="ad-card-hd">Live multiplier inspector</h3>
              <p className="text-[12px] font-semibold text-[#A3A4A0]">Every factor the engine is applying right now, per slot.</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setInspectDate(addDays(inspectDate, -1))} aria-label="Previous day" className="ad-btn ad-btn-ghost !px-2"><ChevronLeft className="h-4 w-4" /></button>
            <Input type="date" value={inspectDate} onChange={(e) => setInspectDate(e.target.value)} className="ad-input w-38 h-8 text-[13px]" />
            <button onClick={() => setInspectDate(addDays(inspectDate, 1))} aria-label="Next day" className="ad-btn ad-btn-ghost !px-2"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>

        {weather && (
          <div className="px-4 py-2.5 bg-[#131313] border-b border-[#131313] flex flex-wrap items-center gap-2 text-[12px] font-bold text-[#A3A4A0]">
            <span className="ad-chip ad-chip-white">
              {DAYS[inspectDow]} · {d}/{m}
            </span>
            <span className="ad-chip ad-chip-white">
              {weather.rainProb > 40 ? <CloudRain className="h-3.5 w-3.5 text-[#9cc3f7]" /> : <Sun className="h-3.5 w-3.5 text-[#e3c078]" />}
              {weather.rainProb}% rain chance
            </span>
            <span className="ad-chip ad-chip-white">
              <Thermometer className="h-3.5 w-3.5 text-[#e5484d]" /> {weather.tempC}°C
            </span>
            {peak && (
              <span className="ad-chip ad-chip-white">
                <TrendingDown className="h-3.5 w-3.5 text-[#07F468]" /> {bdt(peak.min.price)} at {peak.min.label}
                <TrendingUp className="h-3.5 w-3.5 text-[#e5484d] ml-2" /> {bdt(peak.max.price)} at {peak.max.label}
              </span>
            )}
          </div>
        )}

        {loadingSlots ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[#C2C2BE]" /></div>
        ) : (
          <div className="overflow-x-auto ad-scroll max-h-[30rem] overflow-y-auto">
            <table className="ad-table min-w-[860px]">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="text-left">Slot</th>
                  <th>Base</th>
                  <th>M time</th>
                  <th>M demand</th>
                  <th>M lead</th>
                  <th>M rain</th>
                  <th>M temp</th>
                  <th>M season</th>
                  <th>Final</th>
                  <th>Signal</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((s) => {
                  const mult = s.multipliers;
                  const cell = (v: number) => (
                    <td className={`text-center font-mono font-bold ${v > 1 ? "text-[#e5484d]" : v < 1 ? "text-[#07F468]" : "text-[#A3A4A0]"}`}>
                      {v}×
                    </td>
                  );
                  return (
                    <tr key={s.startMin}>
                      <td className="px-3 font-black text-[#E7E7E3] whitespace-nowrap">{s.label}<div className="text-[10.5px] font-bold text-[#A3A4A0]">{minToLabel(s.startMin, 60)}</div></td>
                      <td className="text-center font-mono text-[#C2C2BE]">{s.basePrice}</td>
                      {cell(mult.time)}
                      {cell(mult.demand)}
                      {cell(mult.lead)}
                      {cell(mult.weather)}
                      {cell(mult.temp)}
                      {cell(mult.season)}
                      <td className="text-center font-black text-[#E7E7E3]">{bdt(s.price)}</td>
                      <td>
                        {s.badge ? (
                          <span className={`ad-chip ${s.badge.type === "discount" ? "ad-chip-lime" : "ad-chip-amber"}`}>
                            {s.badge.type === "discount" ? "−" : "+"}{s.badge.pct}% {s.badge.label}
                          </span>
                        ) : s.status !== "available" ? (
                          <span className="text-[10.5px] font-black text-[#A3A4A0] uppercase">{s.status}</span>
                        ) : (
                          <span className="text-[10.5px] font-bold text-[#A3A4A0]">at base</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ============ cheat panels — navy match cards, same family as the dashboard ============ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          { icon: TrendingUp, title: "Pushes price up", cls: "ad-chip-pink", color: "#ff8ab8", items: ["Floodlight prime (7pm+) ×1.35", "Occupancy 85%+ ×1.4", "Prime booking window ×1.15", "Perfect winter evening ×1.1", "Winter peak season ×1.15"] },
          { icon: TrendingDown, title: "Pushes price down", cls: "ad-chip-lime", color: "#97FCC1", items: ["Early bird (>7 days) ×0.9", "Last-minute deal (<3h) ×0.75", "Rain risk ×0.75–0.95", "Scorching heat ×0.85", "Summer season ×0.9", "Quiet day ×0.9"] },
          { icon: Pin, title: "Admin pin beats all", cls: "ad-chip-blue", color: "#9cc3f7", items: ["Schedule → open slot → Set price", "Overrides the formula until removed", "Guests see an “Admin set” chip", "Great for tournaments & offers"] },
        ].map((card) => (
          <div key={card.title} className="ad-navycard p-4">
            <div className="flex items-center gap-2 mb-2.5">
              <span className={`ad-chip ${card.cls}`}><card.icon className="h-3.5 w-3.5" style={{ color: card.color }} /> {card.title}</span>
            </div>
            <ul className="space-y-2 text-[12.5px] font-semibold text-[#C2C2BE]">
              {card.items.map((i) => <li key={i} className="flex gap-1.5"><span className="text-[#C2C2BE]">•</span> {i}</li>)}
            </ul>
          </div>
        ))}
      </div>

      <p className="text-[12px] font-semibold text-[#A3A4A0] flex items-center gap-1.5">
        <TrendingUp className="h-3.5 w-3.5 shrink-0" />
        Weather + temperature refresh every 3 hours from the forecast feed; demand re-computes with every booking.
      </p>
      <Label className="sr-only">Pricing engine panel</Label>
    </div>
  );
}
