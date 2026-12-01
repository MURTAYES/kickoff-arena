// Airline-style dynamic pricing engine — Bangladesh edition.
//
//   P_final = clamp( round(P_base × M_time × M_demand × M_lead × M_weather × M_temp × M_season), P_min, P_max )
//
// Multiplier ranges:
//   M_time    0.80 – 1.35   daylight vs floodlight prime
//   M_demand  0.90 – 1.40   daily occupancy
//   M_lead    0.70 – 1.15   early-bird / prime window / last-minute liquidation
//   M_weather 0.75 – 1.10   rain forecast discount / clear-evening premium
//   M_temp    0.85 – 1.00   temperature comfort (scorching afternoons cost less)
//   M_season  0.90 – 1.15   winter peak / summer heat / monsoon / festival autumn
//
// Admin-set price overrides (SlotOverride) pin a slot price and beat the formula.
// Rates are computed on calendar load and cached for 10 minutes.

import { db } from "@/lib/db";
import { slotEpoch, dhakaNow, dayOfWeek } from "@/lib/tz";
import type { BookingStatus, SlotStatus } from "@/lib/state";

export interface Multipliers {
  time: number;
  demand: number;
  lead: number;
  weather: number;
  temp: number;
  season: number;
}

export interface WeatherInfo {
  rainProb: number;
  tempC: number;
  condition: string;
}

export interface PricedSlot {
  startMin: number;
  label: string; // "6:00 AM"
  basePrice: number;
  price: number;
  status: SlotStatus;
  badge: { type: "discount" | "surge"; label: string; pct: number } | null;
  multipliers: Multipliers;
}

// ---------------------------------------------------------------- weather ---
// MVP: deterministic mock forecast feed (no external API key in sandbox).
// Simulates a background job polling every 3 hours — values are seeded by
// (date, 3-hour bucket) so they stay stable within a polling window.
// Tuned for Dhaka: hot dry summer (Mar-May), monsoon (Jun-Oct), mild winter.

function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function mockWeather(date: string): WeatherInfo {
  const bucket = Math.floor(Date.now() / (3 * 3600_000)); // 3-hour poll cadence
  const r1 = seedFrom(`${date}|${bucket}|rain`);
  const r2 = seedFrom(`${date}|${bucket}|temp`);
  const m = Number(date.split("-")[1]);
  const monsoon = m >= 6 && m <= 10; // Bangladesh monsoon: Jun–Oct
  const summer = m >= 3 && m <= 5; // hot dry season
  const winter = m === 12 || m <= 2;
  const rainProb = Math.round(monsoon ? 20 + r1 * 75 : winter ? r1 * 12 : 5 + r1 * 35);
  const base = summer ? 30 : monsoon ? 27 : winter ? 20 : 27;
  const span = summer ? 10 : monsoon ? 6 : winter ? 9 : 8;
  const tempC = Math.round(base + r2 * span);
  let condition = "Clear";
  if (rainProb > 60) condition = "Heavy Rain Likely";
  else if (rainProb > 40) condition = "Rain Likely";
  else if (rainProb > 20) condition = "Partly Cloudy";
  else if (tempC >= 36) condition = "Heat Wave";
  else if (tempC >= 33) condition = "Hot & Clear";
  else if (winter && tempC <= 16) condition = "Cool & Pleasant";
  return { rainProb, tempC, condition };
}

export async function getWeather(date: string): Promise<WeatherInfo> {
  const cached = await db.weatherCache.findUnique({ where: { date } });
  const stale = !cached || Date.now() - cached.updatedAt.getTime() > 3 * 3600_000;
  if (stale) {
    const w = mockWeather(date);
    await db.weatherCache.upsert({
      where: { date },
      create: { date, rainProb: w.rainProb, tempC: w.tempC, condition: w.condition },
      update: { rainProb: w.rainProb, tempC: w.tempC, condition: w.condition, updatedAt: new Date() },
    });
    return w;
  }
  return { rainProb: cached.rainProb, tempC: cached.tempC, condition: cached.condition };
}

// ------------------------------------------------------------ multipliers ---

export function timeMultiplier(startMin: number): { value: number; label: string } {
  const h = startMin / 60;
  if (h >= 19) return { value: 1.35, label: "Floodlight Prime" };
  if (h >= 17) return { value: 1.1, label: "Evening" };
  if (h >= 12) return { value: 0.9, label: "Afternoon" };
  if (h >= 10) return { value: 0.85, label: "Morning" };
  return { value: 0.8, label: "Early Morning" };
}

export function demandMultiplier(occupancyPct: number): { value: number; label: string } {
  if (occupancyPct >= 85) return { value: 1.4, label: "Peak Demand" };
  if (occupancyPct >= 70) return { value: 1.3, label: "Filling Fast" };
  if (occupancyPct >= 50) return { value: 1.15, label: "High Demand" };
  if (occupancyPct >= 25) return { value: 1.0, label: "" };
  return { value: 0.9, label: "Quiet Day" };
}

export function leadMultiplier(slotEpochMs: number, nowEpoch: number, occupancyPct: number): { value: number; label: string } {
  const hours = (slotEpochMs - nowEpoch) / 3600_000;
  if (hours < 3) return { value: 0.75, label: "Last-Minute Deal" };
  if (hours > 168) return { value: 0.9, label: "Early Bird" };
  if (hours >= 24 && hours <= 72 && occupancyPct >= 60) return { value: 1.15, label: "Prime Booking Window" };
  return { value: 1.0, label: "" };
}

export function weatherMultiplier(w: WeatherInfo, startMin: number): { value: number; label: string } {
  if (w.rainProb > 60) return { value: 0.75, label: "Rain Discount" };
  if (w.rainProb > 40) return { value: 0.85, label: "Rain Risk Discount" };
  if (w.rainProb > 20) return { value: 0.95, label: "Light Rain Risk" };
  if (w.rainProb < 10 && w.tempC >= 18 && w.tempC <= 30 && startMin >= 19 * 60)
    return { value: 1.1, label: "Perfect Evening" };
  return { value: 1.0, label: "" };
}

/** Temperature comfort — scorching afternoons are discounted, mild evenings aren't. */
export function tempMultiplier(w: WeatherInfo): { value: number; label: string } {
  if (w.tempC >= 36) return { value: 0.85, label: "Scorching Heat" };
  if (w.tempC >= 33) return { value: 0.92, label: "Hot Day" };
  if (w.tempC < 14) return { value: 0.95, label: "Chilly Morning" };
  return { value: 1.0, label: "" };
}

/** Bangladesh seasons — winter is peak playing weather, summer is avoided. */
export function seasonMultiplier(date: string): { value: number; label: string } {
  const m = Number(date.split("-")[1]);
  if (m === 12 || m <= 2) return { value: 1.15, label: "Winter Peak" };
  if (m >= 3 && m <= 5) return { value: 0.9, label: "Summer Heat" };
  if (m >= 6 && m <= 9) return { value: 0.95, label: "Monsoon" };
  return { value: 1.05, label: "Festival Autumn" };
}

// ------------------------------------------------------------------ cache ---
// 10-minute pricing cache keyed by date+duration, invalidated on booking writes.

interface CacheEntry {
  at: number;
  slots: PricedSlot[];
  occupancyPct: number;
}
const globalCache = globalThis as unknown as { __pricingCache?: Map<string, CacheEntry> };
const cache = (globalCache.__pricingCache ??= new Map<string, CacheEntry>());
const CACHE_TTL = 10 * 60_000;

export function invalidatePricing(date?: string) {
  if (!date) cache.clear();
  else for (const k of cache.keys()) if (k.startsWith(date)) cache.delete(k);
}

function badgeFor(base: number, price: number, mults: Multipliers): PricedSlot["badge"] {
  if (price < base) {
    const pct = Math.round(((base - price) / base) * 100);
    const sources: Array<[string, number]> = [
      ["Rain Discount", mults.weather],
      ["Last-Minute Deal", mults.lead === 0.75 ? 0.75 : 9],
      ["Early Bird", mults.lead === 0.9 ? 0.9 : 9],
      ["Quiet Day", mults.demand === 0.9 ? 0.9 : 9],
      ["Heat Discount", mults.temp],
      ["Monsoon Season", mults.season],
    ];
    sources.sort((a, b) => a[1] - b[1]);
    return { type: "discount", label: sources[0][0], pct };
  }
  if (price > base) {
    const pct = Math.round(((price - base) / base) * 100);
    const sources: Array<[string, number]> = [
      ["Peak Demand", mults.demand],
      ["Floodlight Prime", mults.time],
      ["Prime Window", mults.lead === 1.15 ? 1.15 : 0],
      ["Perfect Evening", mults.weather],
      ["Winter Peak", mults.season],
    ];
    sources.sort((a, b) => b[1] - a[1]);
    return { type: "surge", label: sources[0][1] > 1 ? sources[0][0] : "Peak Time", pct };
  }
  return null;
}

// -------------------------------------------------------------- main entry ---

export interface ActiveInterval {
  startMin: number;
  durationMins: number;
  kind: "booked" | "held" | "blocked";
}

/** Statuses that physically occupy the turf (see lib/state.ts lifecycle). */
const ACTIVE_ON_TURF: BookingStatus[] = ["PENDING", "CONFIRMED", "MAINTENANCE"];

/** All active (PENDING unexpired / CONFIRMED / MAINTENANCE) intervals for a date. */
export async function activeIntervals(date: string): Promise<ActiveInterval[]> {
  const rows = await db.booking.findMany({
    where: { date, status: { in: ACTIVE_ON_TURF } },
    select: {
      status: true,
      expiresAt: true,
      slots: { select: { date: true, startMin: true, durationMins: true } },
    },
  });
  const nowMs = Date.now();
  const out: ActiveInterval[] = [];
  for (const b of rows) {
    if (b.status === "PENDING" && b.expiresAt && b.expiresAt.getTime() < nowMs) continue;
    for (const s of b.slots) {
      if (s.date !== date) continue;
      out.push({
        startMin: s.startMin,
        durationMins: s.durationMins,
        kind: b.status === "MAINTENANCE" ? "blocked" : b.status === "PENDING" ? "held" : "booked",
      });
    }
  }
  return out;
}

export function overlaps(aStart: number, aDur: number, iv: ActiveInterval): boolean {
  const aEnd = aStart + aDur;
  const bEnd = iv.startMin + iv.durationMins;
  return aStart < bEnd && iv.startMin < aEnd;
}

export async function priceDay(date: string, durationMins: number): Promise<{
  slots: PricedSlot[];
  weather: WeatherInfo;
  occupancyPct: number;
  openHour: number;
  closeHour: number;
}> {
  const key = `${date}|${durationMins}`;
  const hit = cache.get(key);
  const weather = await getWeather(date);
  if (hit && Date.now() - hit.at < CACHE_TTL) {
    // Overlay live slot status so expired holds clear immediately without waiting for TTL
    const nowEpoch = Date.now();
    const intervals = await activeIntervals(date);
    const liveSlots = hit.slots.map((s) => {
      const iv = intervals.find((x) => overlaps(s.startMin, durationMins, x));
      const isPast = slotEpoch(date, Math.floor(s.startMin / 60)) + (s.startMin % 60) * 60_000 <= nowEpoch;
      const status: PricedSlot["status"] = iv ? iv.kind : isPast ? "past" : "available";
      const badge = status === "available" ? (s.badge ?? badgeFor(s.basePrice, s.price, s.multipliers)) : null;
      return { ...s, status, badge };
    });
    return { slots: liveSlots, weather, occupancyPct: hit.occupancyPct, openHour: liveSlots[0] ? Math.floor(liveSlots[0].startMin / 60) : 6, closeHour: 23 };
  }

  const now = dhakaNow();
  const dow = dayOfWeek(date);
  const cfg = await db.slotConfig.findFirst({ where: { dayOfWeek: dow } });
  const settings = await db.settings.findUnique({ where: { id: "main" } });
  if (!cfg || !settings) throw new Error("Turf not configured");

  // admin price overrides pin specific slots on this date
  const overrides = await db.slotOverride.findMany({ where: { date } });
  const overrideMap = new Map(overrides.map((o) => [o.startMin, o.price]));

  // slot grid for the requested duration (60 or 90 mins)
  const startMins: number[] = [];
  for (let m = cfg.openHour * 60; m + durationMins <= cfg.closeHour * 60; m += durationMins) startMins.push(m);

  // occupancy = booked turf-minutes / operating turf-minutes (independent of grid)
  const dayMinutes = (cfg.closeHour - cfg.openHour) * 60;
  const bookedMinutes = await db.bookingSlot.aggregate({
    where: { date, booking: { status: { in: ["CONFIRMED", "MAINTENANCE"] } } },
    _sum: { durationMins: true },
  });
  const occupancyPct = Math.min(100, Math.round(((bookedMinutes._sum.durationMins ?? 0) / dayMinutes) * 100));

  const intervals = await activeIntervals(date);
  const mSeason = seasonMultiplier(date);

  const slots: PricedSlot[] = startMins.map((sm) => {
    const base = cfg.basePrice;
    const mTime = timeMultiplier(sm);
    const mDemand = demandMultiplier(occupancyPct);
    const mLead = leadMultiplier(slotEpoch(date, Math.floor(sm / 60)), now.epoch, occupancyPct);
    const mWeather = weatherMultiplier(weather, sm);
    const mTemp = tempMultiplier(weather);
    const mults: Multipliers = { time: mTime.value, demand: mDemand.value, lead: mLead.value, weather: mWeather.value, temp: mTemp.value, season: mSeason.value };
    const raw = base * mults.time * mults.demand * mults.lead * mults.weather * mults.temp * mults.season;
    let price = Math.min(cfg.ceilingPrice, Math.max(cfg.floorPrice, Math.round(raw)));
    let badge = badgeFor(base, price, mults);

    const pinned = overrideMap.get(sm);
    if (pinned !== undefined && pinned !== price) {
      price = Math.max(0, pinned);
      badge = { type: price < base ? "discount" : "surge", label: "Admin set", pct: Math.round(Math.abs(price - base) / base * 100) };
    }

    const iv = intervals.find((x) => overlaps(sm, durationMins, x));
    const isPast = slotEpoch(date, Math.floor(sm / 60)) + (sm % 60) * 60_000 <= now.epoch;
    const status: PricedSlot["status"] = iv ? iv.kind : isPast ? "past" : "available";

    return {
      startMin: sm,
      label: slotLabel(sm),
      basePrice: base,
      price,
      status,
      badge: status === "available" ? badge : null,
      multipliers: mults,
    };
  });

  cache.set(key, { at: Date.now(), slots, occupancyPct });
  return { slots, weather, occupancyPct, openHour: cfg.openHour, closeHour: cfg.closeHour };
}

export function slotLabel(startMin: number): string {
  const h24 = Math.floor(startMin / 60);
  const mm = startMin % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mm).padStart(2, "0")} ${suffix}`;
}

/** Re-price specific startMin values exactly like the grid (used at hold/checkout). */
export async function priceSpecific(date: string, startMins: number[], durationMins: number): Promise<PricedSlot[]> {
  const { slots } = await priceDay(date, durationMins);
  return startMins.map((sm) => {
    const s = slots.find((x) => x.startMin === sm);
    if (!s) throw new Error(`Slot ${slotLabel(sm)} not offered`);
    return s;
  });
}
