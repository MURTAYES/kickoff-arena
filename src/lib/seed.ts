// Idempotent seeding: turf config + 60 days of realistic demo history (Dhaka,
// Bangladesh — ৳, bKash/Nagad/Rocket, VAT 15%) plus a Food Corner catalogue and
// sales history so the admin dashboard, POS and profit tools have meaningful
// data on first run.
import crypto from "crypto";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { dhakaNow, addDays, dayOfWeek, slotEpoch } from "@/lib/tz";
import { timeMultiplier, demandMultiplier, mockWeather, weatherMultiplier, tempMultiplier, seasonMultiplier } from "@/lib/pricing";

// Deterministic PRNG so demo data is stable across reseeds
function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 14), t >>> 10) + 0x6d2b79f5) | 0;
    t = (t ^ (t >>> 14)) >>> 0;
    return t / 4294967296;
  };
}

function refGen(rand: () => number): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let r = "KA-";
  for (let i = 0; i < 6; i++) r += chars[Math.floor(rand() * chars.length)];
  return r;
}

const FIRST = ["Rakib", "Tanvir", "Sabbir", "Mehedi", "Nayeem", "Jubayer", "Sagor", "Tamim", "Arif", "Rafi", "Shakib", "Nabil", "Rohan", "Sumon", "Alamin", "Ridoy", "Naeem", "Tuhin", "Fahim", "Sajid"];
const LAST = ["Hasan", "Islam", "Ahmed", "Rahman", "Chowdhury", "Hossain", "Mahmud", "Karim", "Haque", "Alam", "Siddique", "Mia"];
const GROUPS = ["Uttara United", "Mirpur Milan FC", "Dhanmondi Dynamos", "Banani Braves", "Gulshan Giants", "Mohakhali XI", "Badda Bullets", "Night Owls Dhaka", "Sector-7 Strikers", "Crescent Club"];

// Food Corner catalogue — Bangladeshi turf-side favourites + merch
const CANTEEN_ITEMS: Array<{ name: string; category: "DRINK" | "FOOD" | "MERCH"; emoji: string; costPrice: number; salePrice: number; stock: number }> = [
  { name: "Borhani (250ml)", category: "DRINK", emoji: "🥛", costPrice: 28, salePrice: 50, stock: -1 },
  { name: "Masala Cha", category: "DRINK", emoji: "🍵", costPrice: 12, salePrice: 30, stock: -1 },
  { name: "Cold Drink (250ml)", category: "DRINK", emoji: "🥤", costPrice: 20, salePrice: 40, stock: 120 },
  { name: "Mineral Water (1L)", category: "DRINK", emoji: "💧", costPrice: 12, salePrice: 25, stock: -1 },
  { name: "Energy Drink", category: "DRINK", emoji: "⚡", costPrice: 85, salePrice: 140, stock: 60 },
  { name: "Fresh Lime Soda", category: "DRINK", emoji: "🍋", costPrice: 22, salePrice: 60, stock: -1 },
  { name: "Singara (2 pcs)", category: "FOOD", emoji: "🥟", costPrice: 14, salePrice: 30, stock: -1 },
  { name: "Fuchka (6 pcs)", category: "FOOD", emoji: "🫓", costPrice: 25, salePrice: 60, stock: -1 },
  { name: "Chicken Sandwich", category: "FOOD", emoji: "🥪", costPrice: 65, salePrice: 130, stock: 40 },
  { name: "French Fries", category: "FOOD", emoji: "🍟", costPrice: 35, salePrice: 90, stock: -1 },
  { name: "Chicken Fry (4 pcs)", category: "FOOD", emoji: "🍗", costPrice: 90, salePrice: 180, stock: 30 },
  { name: "Kacchi (small pack)", category: "FOOD", emoji: "🍚", costPrice: 120, salePrice: 220, stock: 20 },
  { name: "KickOff Jersey", category: "MERCH", emoji: "👕", costPrice: 550, salePrice: 990, stock: 25 },
  { name: "Grip Socks", category: "MERCH", emoji: "🧦", costPrice: 90, salePrice: 190, stock: 60 },
  { name: "Shin Guards", category: "MERCH", emoji: "🛡️", costPrice: 260, salePrice: 470, stock: 20 },
  { name: "KickOff Cap", category: "MERCH", emoji: "🧢", costPrice: 170, salePrice: 350, stock: 35 },
  { name: "Football (Size 5)", category: "MERCH", emoji: "⚽", costPrice: 780, salePrice: 1350, stock: 12 },
  { name: "Wrist Band", category: "MERCH", emoji: "💪", costPrice: 35, salePrice: 90, stock: 80 },
];

const globalSeed = globalThis as unknown as { __seededMonth?: string };

export async function ensureSeeded(): Promise<void> {
  const monthKey = dhakaNow().date.slice(0, 7);
  if (globalSeed.__seededMonth === monthKey) return;
  const existing = await db.settings.findUnique({ where: { id: "main" } });
  if (existing) {
    await applyRecurringTemplates();
    globalSeed.__seededMonth = monthKey;
    return;
  }
  await seedAll();
  globalSeed.__seededMonth = monthKey;
}

async function seedAll() {
  const rand = mulberry32(20261110);
  const now = dhakaNow();
  const today = now.date;

  await db.settings.create({
    data: {
      id: "main",
      turfName: "KickOff Arena",
      location: "Plot 12, Rabindra Sarani, Uttara, Dhaka 1230",
      tagline: "Premium floodlit 5-a-side turf • Book in 60 seconds, no account needed",
      ownerEmail: process.env.OWNER_EMAIL || "admin@kickoff.com.bd",
      ownerPassword: hashPassword(process.env.OWNER_PASSWORD || "kickoff123"),
      ownerPhone: "+880 1712-345678",
      authSecret: crypto.randomBytes(32).toString("hex"),
      advanceEnabled: true,
      advancePercent: 30,
      gatewayFeePct: 2,
      taxPct: 15, // Bangladesh VAT
      openHour: 6,
      closeHour: 23,
      floorPrice: 700,
      ceilingPrice: 3000,
    },
  });

  // Slot configs: weekday base ৳1200, Fri/Sat/Sun base ৳1500
  for (let dow = 0; dow < 7; dow++) {
    const weekend = dow === 0 || dow === 5 || dow === 6; // Fri/Sat weekend in BD (Sun is working day)
    await db.slotConfig.create({
      data: { dayOfWeek: dow, openHour: 6, closeHour: 23, basePrice: weekend ? 1500 : 1200, floorPrice: 700, ceilingPrice: 3000, slotMins: 60 },
    });
  }

  const priceFor = (date: string, startMin: number, occupancy: number) => {
    const dow = dayOfWeek(date);
    const base = dow === 0 || dow === 5 || dow === 6 ? 1500 : 1200;
    const w = mockWeather(date);
    const mTime = timeMultiplier(startMin);
    const mDemand = demandMultiplier(occupancy);
    const mWeather = weatherMultiplier(w, startMin);
    const mTemp = tempMultiplier(w);
    const mSeason = seasonMultiplier(date);
    const raw = base * mTime.value * mDemand.value * 1.0 * mWeather.value * mTemp.value * mSeason.value;
    const price = Math.min(3000, Math.max(700, Math.round(raw)));
    const mults = { time: mTime.value, demand: mDemand.value, lead: 1.0, weather: mWeather.value, temp: mTemp.value, season: mSeason.value };
    return { price, base, mults };
  };

  const createdRefs = new Set<string>();
  const makeBooking = async (opts: {
    date: string;
    startMins: number[];
    durationMins: number;
    status: string;
    channel: string;
    method: string;
    advance?: boolean;
    guestName?: string;
    createdAtBeforeH?: number;
  }) => {
    const { date, startMins, durationMins, status, channel, method } = opts;
    if (!startMins.length) return;
    const priced = startMins.map((sm) => priceFor(date, sm, 50));
    const total = priced.reduce((a, p) => a + p.price, 0);
    const amountPaid = status === "CONFIRMED" ? (opts.advance ? Math.round((total * 30) / 100 / 50) * 50 : total) : 0;
    let ref = refGen(rand);
    while (createdRefs.has(ref)) ref = refGen(rand);
    createdRefs.add(ref);
    const name = opts.guestName ?? `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
    const phone = `+880 1${Math.floor(3 + rand() * 7)}${String(Math.floor(10000000 + rand() * 89999999))}`;
    await db.booking.create({
      data: {
        ref,
        date,
        guestName: name,
        guestPhone: phone,
        guestEmail: rand() > 0.6 ? `${name.split(" ")[0].toLowerCase()}${Math.floor(rand() * 99)}@gmail.com` : null,
        totalQuoted: total,
        amountPaid,
        pendingBalance: status === "CONFIRMED" ? total - amountPaid : 0,
        paymentMethod: method,
        channel,
        status,
        advanceOnly: !!opts.advance,
        multipliers: JSON.stringify(startMins.map((sm, i) => ({ startMin: sm, ...priced[i].mults }))),
        createdAt: new Date(slotEpoch(date, Math.floor(startMins[0] / 60)) - (opts.createdAtBeforeH ?? 1 + Math.floor(rand() * 72)) * 3600_000),
        confirmedAt: status === "CONFIRMED" ? new Date(slotEpoch(date, Math.floor(startMins[0] / 60)) - Math.floor(rand() * 24) * 3600_000) : null,
        slots: {
          create: startMins.map((sm, i) => ({ date, startMin: sm, durationMins, basePrice: priced[i].base, price: priced[i].price })),
        },
      },
    });
  };

  // Past 60 days: 40–85% occupancy, evening-weighted, mixed channels
  const pastDays = 60;
  for (let i = pastDays; i >= 1; i--) {
    const date = addDays(today, -i);
    const dow = dayOfWeek(date);
    const weekend = dow === 0 || dow === 5 || dow === 6; // Fri/Sat/Sun busiest in BD
    const occupancy = Math.round(weekend ? 55 + rand() * 30 : 35 + rand() * 35);
    const count = Math.max(2, Math.round((occupancy / 100) * 17));
    // evening-weighted random hours (6..22), unique
    const weights = [1, 1, 2, 3, 4, 5, 6, 8, 10, 10, 9, 7, 6, 4, 3, 2, 2];
    const hours: number[] = [];
    for (let k = 0; k < count; k++) {
      const total = weights.reduce((a, b) => a + b, 0);
      let t = rand() * total;
      for (let h = 6; h <= 22; h++) {
        t -= weights[h - 6];
        if (t <= 0) {
          if (!hours.includes(h)) hours.push(h);
          break;
        }
      }
    }
    for (const h of hours) {
      const methodRoll = rand();
      const method = methodRoll < 0.4 ? "BKASH" : methodRoll < 0.55 ? "NAGAD" : methodRoll < 0.65 ? "ROCKET" : methodRoll < 0.75 ? "CARD" : methodRoll < 0.92 ? "CASH" : "POS";
      const channel = method === "CASH" || method === "POS" ? "WALKIN" : "ONLINE";
      const advance = channel === "ONLINE" && rand() < 0.12;
      const group = rand() < 0.3;
      const guestName = group ? GROUPS[Math.floor(rand() * GROUPS.length)] : undefined;
      const durationMins = rand() < 0.15 ? 90 : 60;
      const startMins = [h * 60];
      await makeBooking({ date, startMins, durationMins, status: "CONFIRMED", channel, method, advance, guestName });
    }
  }

  // Today: fill past hours + one future booking + a maintenance block
  {
    const date = today;
    const pastHours = Array.from({ length: 17 }, (_, i) => 6 + i).filter((h) => slotEpoch(date, h) <= Date.now());
    for (const h of pastHours) {
      if (rand() < 0.55) {
        const method = rand() < 0.5 ? "CASH" : "BKASH";
        await makeBooking({ date, startMins: [h * 60], durationMins: 60, status: "CONFIRMED", channel: method === "CASH" ? "WALKIN" : "ONLINE", method });
      }
    }
    const futureH = now.hour + 2;
    if (futureH <= 22 && slotEpoch(date, futureH) > Date.now()) {
      await makeBooking({ date, startMins: [futureH * 60], durationMins: 60, status: "CONFIRMED", channel: "ONLINE", method: "BKASH", guestName: "Uttara United", advance: rand() < 0.4, createdAtBeforeH: 30 });
    }
    if (slotEpoch(date, 22) > Date.now()) {
      await makeBooking({ date, startMins: [22 * 60], durationMins: 60, status: "MAINTENANCE", channel: "MAINTENANCE", method: "", guestName: "Floodlight servicing" });
    }
  }

  // Next 13 days: scattered advance bookings
  for (let i = 1; i <= 13; i++) {
    const date = addDays(today, i);
    const dow = dayOfWeek(date);
    const weekend = dow === 0 || dow === 5 || dow === 6;
    const count = Math.round((weekend ? 4 : 2) + rand() * (weekend ? 3 : 2));
    const weights = [1, 1, 2, 3, 4, 5, 6, 8, 10, 10, 9, 7, 6, 4, 3, 2, 2];
    const hours: number[] = [];
    for (let k = 0; k < count; k++) {
      const total = weights.reduce((a, b) => a + b, 0);
      let t = rand() * total;
      for (let h = 6; h <= 22; h++) {
        t -= weights[h - 6];
        if (t <= 0) {
          if (!hours.includes(h)) hours.push(h);
          break;
        }
      }
    }
    for (const h of hours) {
      const method = rand() < 0.55 ? "BKASH" : rand() < 0.75 ? "NAGAD" : "CARD";
      const advance = rand() < 0.25;
      await makeBooking({ date, startMins: [h * 60], durationMins: 60, status: "CONFIRMED", channel: "ONLINE", method, advance, createdAtBeforeH: 24 + Math.floor(rand() * 200) });
    }
  }

  // ------------------------------------------------------------- canteen ---
  await db.canteenItem.createMany({
    data: CANTEEN_ITEMS.map((i) => ({ ...i })),
  });
  const canteenItems = await db.canteenItem.findMany();
  const byCategory = (c: string) => canteenItems.filter((i) => i.category === c);
  const pickSale = (r: () => number) => {
    // basket: mostly drinks+food, occasionally merch
    const lines: Array<{ itemId: string; name: string; qty: number; salePrice: number; costPrice: number }> = [];
    const addLine = (item: { id: string; name: string; salePrice: number; costPrice: number }, qty: number) => {
      if (lines.some((l) => l.itemId === item.id)) lines[lines.findIndex((l) => l.itemId === item.id)].qty += qty;
      else lines.push({ itemId: item.id, name: item.name, qty, salePrice: item.salePrice, costPrice: item.costPrice });
    };
    const drinks = byCategory("DRINK");
    const foods = byCategory("FOOD");
    const merch = byCategory("MERCH");
    const nDrinks = 1 + Math.floor(r() * 3);
    for (let k = 0; k < nDrinks; k++) addLine(drinks[Math.floor(r() * drinks.length)], 1 + Math.floor(r() * 3));
    if (r() < 0.65) addLine(foods[Math.floor(r() * foods.length)], 1 + Math.floor(r() * 2));
    if (r() < 0.12) addLine(merch[Math.floor(r() * merch.length)], 1);
    return lines;
  };
  const methodsCanteen = ["CASH", "BKASH", "NAGAD", "CASH", "BKASH"];
  for (let i = pastDays; i >= 0; i--) {
    const date = addDays(today, -i);
    const salesToday = 3 + Math.floor(rand() * 9); // 3–11 transactions/day
    for (let k = 0; k < salesToday; k++) {
      const lines = pickSale(rand);
      if (!lines.length) continue;
      const total = Math.round(lines.reduce((a, l) => a + l.salePrice * l.qty, 0));
      const cost = Math.round(lines.reduce((a, l) => a + l.costPrice * l.qty, 0));
      const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      const ref = "FC-" + Array.from({ length: 6 }, () => chars[Math.floor(rand() * chars.length)]).join("");
      await db.canteenSale.create({
        data: {
          ref,
          date,
          total,
          cost,
          profit: total - cost,
          paymentMethod: methodsCanteen[Math.floor(rand() * methodsCanteen.length)],
          lines: { create: lines.map((l) => ({ itemId: l.itemId, name: l.name, qty: l.qty, salePrice: l.salePrice, costPrice: l.costPrice })) },
        },
      });
    }
  }

  // ------------------------------------------------------------- expenses ---
  const mkExpense = async (e: {
    date: string;
    category: string;
    title: string;
    amount: number;
    vendorName?: string;
    vendorTaxId?: string;
    paymentMode: string;
    assetClass?: string;
    usefulLife?: number;
    notes?: string;
  }) => {
    await db.expense.create({
      data: {
        ...e,
        taxAmount: Math.round(e.amount * 0.15 * 100) / 100, // VAT 15%
        annualDep: e.usefulLife ? Math.round((e.amount / e.usefulLife) * 100) / 100 : null,
      },
    });
  };

  // Recurring templates (auto-populate on the 1st every month)
  await db.recurringTemplate.createMany({
    data: [
      { title: "Groundskeeper salary", category: "MANAGING", amount: 15000, vendorName: "Jahangir Alam (staff)", paymentMode: "CASH" },
      { title: "Night-shift caretaker salary", category: "MANAGING", amount: 13000, vendorName: "Sohel Rana (staff)", paymentMode: "CASH" },
      { title: "Land lease – Uttara plot", category: "MANAGING", amount: 55000, vendorName: "Rupayan Land Development", vendorTaxId: "BIN-004512345-0201", paymentMode: "BANK" },
      { title: "Security services – night shift", category: "MANAGING", amount: 11000, vendorName: "Sentinel Security BD", vendorTaxId: "BIN-004598776-0303", paymentMode: "BANK" },
      { title: "Booking platform & software", category: "MANAGING", amount: 1500, vendorName: "SaaS Sports Cloud", paymentMode: "CARD" },
    ],
  });
  const templates = await db.recurringTemplate.findMany();

  // One recurring expense per template per calendar month across history (incl. current)
  const monthKeys: string[] = [];
  for (let i = pastDays; i >= 0; i--) {
    const mk = addDays(today, -i).slice(0, 7);
    if (!monthKeys.includes(mk)) monthKeys.push(mk);
  }
  for (const mk of monthKeys) {
    for (const t of templates) {
      await mkExpense({ date: `${mk}-01`, category: t.category, title: t.title, amount: t.amount, vendorName: t.vendorName ?? undefined, vendorTaxId: t.vendorTaxId ?? undefined, paymentMode: t.paymentMode });
    }
  }
  await db.recurringTemplate.updateMany({ data: { lastApplied: today.slice(0, 7) } });

  // Utilities & consumables (RUNNING) sprinkled across history
  for (let i = pastDays; i >= 0; i--) {
    const date = addDays(today, -i);
    if (i % 3 === 0) {
      await mkExpense({ date, category: "RUNNING", title: "Floodlight electricity (DESCO)", amount: Math.round((1100 + rand() * 1600) * 100) / 100, vendorName: "DESCO", vendorTaxId: "BIN-0001123456-0101", paymentMode: "BANK" });
    }
    if (i % 5 === 0) {
      await mkExpense({ date, category: "RUNNING", title: "Water supply & sprinklers (WASA)", amount: Math.round((350 + rand() * 600) * 100) / 100, vendorName: "Dhaka WASA", paymentMode: "CASH" });
    }
    if (i % 11 === 0 && i > 0) {
      await mkExpense({ date, category: "RUNNING", title: "Rubber infill top-up", amount: Math.round((3000 + rand() * 2500) * 100) / 100, vendorName: "GreenField Sports BD", vendorTaxId: "BIN-0044778899-0505", paymentMode: "BANK" });
    }
    if (i % 17 === 0 && i > 0) {
      await mkExpense({ date, category: "RUNNING", title: "Goal nets & boundary tape replacement", amount: Math.round((1400 + rand() * 900) * 100) / 100, vendorName: "GreenField Sports BD", vendorTaxId: "BIN-0044778899-0505", paymentMode: "CASH" });
    }
    if (i % 23 === 0 && i > 0) {
      await mkExpense({ date, category: "RUNNING", title: "Deep cleaning & turf grooming", amount: Math.round((2000 + rand() * 800) * 100) / 100, vendorName: "Sparkle Facility Care", paymentMode: "BKASH" });
    }
  }

  // CapEx (UPGRADE) assets
  await mkExpense({ date: addDays(today, -58), category: "UPGRADE", title: "LED floodlight upgrade (4 towers)", amount: 150000, vendorName: "VoltEdge Lighting BD", vendorTaxId: "BIN-0045221100-0606", paymentMode: "BANK", assetClass: "Electrical Equipment", usefulLife: 10 });
  await mkExpense({ date: addDays(today, -41), category: "UPGRADE", title: "New astroturf carpet (60mm)", amount: 110000, vendorName: "GreenField Sports BD", vendorTaxId: "BIN-0044778899-0505", paymentMode: "BANK", assetClass: "Synthetic Surface", usefulLife: 8 });
  await mkExpense({ date: addDays(today, -19), category: "UPGRADE", title: "Dugout polycarbonate roof", amount: 55000, vendorName: "ShadeStruct BD", vendorTaxId: "BIN-0045334455-0707", paymentMode: "CARD", assetClass: "Building Improvements", usefulLife: 5 });

  // Food corner stock purchase (RUNNING CoGS)
  await mkExpense({ date: addDays(today, -12), category: "RUNNING", title: "Food Corner stock purchase – weekly", amount: Math.round((4500 + rand() * 2500) * 100) / 100, vendorName: "Shwapno Wholesale", paymentMode: "BKASH" });

  // Weather cache warm-up for the visible window
  for (let i = 0; i < 14; i++) {
    const date = addDays(today, i);
    const w = mockWeather(date);
    await db.weatherCache.upsert({
      where: { date },
      create: { date, rainProb: w.rainProb, tempC: w.tempC, condition: w.condition },
      update: {},
    });
  }
}

/** Auto-populate monthly recurring expenses on/after the 1st (idempotent). */
export async function applyRecurringTemplates(): Promise<number> {
  const now = dhakaNow();
  const monthKey = now.date.slice(0, 7);
  const templates = await db.recurringTemplate.findMany({ where: { active: true } });
  let applied = 0;
  for (const t of templates) {
    if (t.lastApplied === monthKey) continue;
    await db.expense.create({
      data: {
        date: `${monthKey}-01`,
        category: t.category,
        title: t.title,
        amount: t.amount,
        taxAmount: Math.round(t.amount * 0.15 * 100) / 100, // VAT 15%
        vendorName: t.vendorName,
        vendorTaxId: t.vendorTaxId,
        paymentMode: t.paymentMode,
        assetClass: t.assetClass,
        usefulLife: t.usefulLife,
        annualDep: t.usefulLife ? Math.round((t.amount / t.usefulLife) * 100) / 100 : null,
        fromTemplate: t.title,
      },
    });
    await db.recurringTemplate.update({ where: { id: t.id }, data: { lastApplied: monthKey } });
    applied++;
  }
  return applied;
}

/** Purge expired 7-minute holds (lazy cleanup, runs on reads/writes). */
export async function purgeExpiredHolds(): Promise<void> {
  await db.booking.deleteMany({
    where: { status: "PENDING", expiresAt: { lt: new Date() } },
  });
}
