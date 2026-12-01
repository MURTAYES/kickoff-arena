"use client";

// Food Corner POS + menu manager + profit cockpit — control-room edition.
// Drinks / food / merchandise sales at the venue counter — the admin taps
// items, takes bKash/cash, and every sale's cost & profit lands on the
// dashboard automatically.

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Loader2, Plus, Minus, Trash2, ShoppingCart, Banknote, Smartphone, CreditCard,
  UtensilsCrossed, CupSoda, Shirt, TrendingUp, PackageCheck, Receipt,
  Milk, Coffee, GlassWater, Zap, Citrus, Cookie, Shell, Sandwich, Popcorn,
  Drumstick, CookingPot, Footprints, Shield, Volleyball, Dumbbell, Crown,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { bdt } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";
import { useAsyncData, asyncData } from "@/state/use-async-data";
import { BkashMark, NagadMark, CardMark } from "./guest/PayLogos";

const PAY_MARKS: Record<string, React.ComponentType<{ className?: string }>> = {
  BKASH: BkashMark,
  NAGAD: NagadMark,
  CARD: CardMark,
};

interface Item {
  id: string; name: string; category: string; emoji: string;
  costPrice: number; salePrice: number; stock: number; active: boolean;
}
interface Agg {
  total: number; cost: number; profit: number; count: number; marginPct: number;
  topItems: { id: string; name: string; qty: number; revenue: number; profit: number }[];
  daily: { date: string; revenue: number; profit: number }[];
}
interface CanteenData { items: Item[]; today: Agg; last30: Agg }

const CATS = [
  { id: "DRINK", label: "Drinks", icon: CupSoda },
  { id: "FOOD", label: "Food", icon: UtensilsCrossed },
  { id: "MERCH", label: "Merch", icon: Shirt },
];

const PAY_METHODS = [
  { id: "CASH", label: "Cash", icon: Banknote },
  { id: "BKASH", label: "bKash", icon: Smartphone },
  { id: "NAGAD", label: "Nagad", icon: Smartphone },
  { id: "CARD", label: "Card", icon: CreditCard },
] as const;

// Menu icons drawn from the design system's line-icon set — emojis never
// appear in the POS (they clash with the flat navy/lime/pink language).
const ITEM_ICON_FALLBACK: Record<string, LucideIcon> = {
  DRINK: CupSoda, FOOD: Sandwich, MERCH: Shirt,
};
const ITEM_ICON_MATCH: Array<[RegExp, LucideIcon]> = [
  [/borhani|milk|lassi/i, Milk],
  [/cha\b|chai|tea|coffee/i, Coffee],
  [/water/i, GlassWater],
  [/energy/i, Zap],
  [/lime|lemon|mojito/i, Citrus],
  [/singara|samosa|cookie|biscuit|pastry/i, Cookie],
  [/fuchka|pani puri|shell/i, Shell],
  [/sandwich|burger/i, Sandwich],
  [/fries|chips|popcorn/i, Popcorn],
  [/chicken|fry|wing|drumstick/i, Drumstick],
  [/kacchi|biryani|rice|curry|bowl/i, CookingPot],
  [/jersey|shirt|t-?shirt/i, Shirt],
  [/sock/i, Footprints],
  [/shin|guard|shield/i, Shield],
  [/cap|hat/i, Crown],
  [/football|ball/i, Volleyball],
  [/wrist|band|grip/i, Dumbbell],
];
function itemIcon(item: { name: string; category: string }): LucideIcon {
  for (const [re, icon] of ITEM_ICON_MATCH) if (re.test(item.name)) return icon;
  return ITEM_ICON_FALLBACK[item.category] ?? UtensilsCrossed;
}

// POS cards wear the real product as a blurred photo backdrop (generated
// product shots in /public/food) — matched by name; unmatched items (e.g.
// custom menu entries) fall back to the flat navy tile, which still reads.
const ITEM_IMG_MATCH: Array<[RegExp, string]> = [
  [/borhani/i, "/food/borhani.jpg"],
  [/masala\s*cha|cha\b|chai/i, "/food/masala-cha.jpg"],
  [/cold\s*drink|cola|soft\s*drink/i, "/food/cold-drink.jpg"],
  [/water/i, "/food/mineral-water.jpg"],
  [/energy/i, "/food/energy-drink.jpg"],
  [/lime|soda|mojito/i, "/food/lime-soda.jpg"],
  [/singara|samosa/i, "/food/singara.jpg"],
  [/fuchka|pani\s*puri/i, "/food/fuchka.jpg"],
  [/sandwich|burger/i, "/food/chicken-sandwich.jpg"],
  [/fries|chips/i, "/food/french-fries.jpg"],
  [/chicken\s*fry|drumstick/i, "/food/chicken-fry.jpg"],
  [/kacchi|biryani/i, "/food/kacchi.jpg"],
  [/jersey/i, "/food/jersey.jpg"],
  [/sock/i, "/food/grip-socks.jpg"],
  [/shin|guard/i, "/food/shin-guards.jpg"],
  [/\bcap\b|hat/i, "/food/cap.jpg"],
  [/football|\bball\b/i, "/food/football.jpg"],
  [/wrist|\bband\b/i, "/food/wrist-band.jpg"],
];
function itemImg(name: string): string | null {
  for (const [re, img] of ITEM_IMG_MATCH) if (re.test(name)) return img;
  return null;
}

export default function CanteenPanel({ refreshTick }: { refreshTick: number }) {
  // async data machine — boot gate + error retry (old: data|null, silent catch)
  const canteenQ = useAsyncData<CanteenData>(async () => {
    const r = await ownerFetch("/api/owner/canteen");
    if (!r.ok) throw new Error("Could not load food corner data");
    return (await r.json()) as CanteenData;
  }, [refreshTick]);
  const data = asyncData(canteenQ.state);
  const load = canteenQ.reload; // same name every mutation already called

  const [cat, setCat] = useState<string>("DRINK");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [pay, setPay] = useState<"CASH" | "BKASH" | "NAGAD" | "CARD">("CASH");
  // busy names the mutation in flight (sell vs save-item), not one boolean
  const [busyAction, setBusyAction] = useState<"sell" | "save-item" | null>(null);
  const busy = busyAction !== null;

  // menu editor machine: closed | add | edit(item) — the old pair
  // (menuOpen:boolean + editItem:null-ness) encoded add/edit mode implicitly
  const [editor, setEditor] = useState<{ kind: "closed" } | { kind: "add" } | { kind: "edit"; item: Item }>({ kind: "closed" });
  const menuOpen = editor.kind !== "closed";
  const editItem = editor.kind === "edit" ? editor.item : null;

  // add/edit form
  const [fName, setFName] = useState("");
  const [fCat, setFCat] = useState("DRINK");
  const [fEmoji, setFEmoji] = useState("🥤");
  const [fCost, setFCost] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fStock, setFStock] = useState("-1");

  const items = useMemo(() => (data?.items ?? []).filter((i) => i.category === cat && i.active), [data, cat]);
  const byId = useMemo(() => new Map((data?.items ?? []).map((i) => [i.id, i])), [data]);

  const cartLines = Object.entries(cart)
    .map(([id, qty]) => ({ item: byId.get(id)!, qty }))
    .filter((l) => l.item && l.qty > 0);
  const cartTotal = cartLines.reduce((a, l) => a + l.item.salePrice * l.qty, 0);
  const cartCost = cartLines.reduce((a, l) => a + l.item.costPrice * l.qty, 0);
  const cartProfit = cartTotal - cartCost;

  const addCart = (item: Item) => {
    setCart((c) => ({ ...c, [item.id]: (c[item.id] ?? 0) + 1 }));
  };
  const decCart = (id: string) => {
    setCart((c) => {
      const next = { ...c, [id]: (c[id] ?? 0) - 1 };
      if (next[id] <= 0) delete next[id];
      return next;
    });
  };

  const sell = async () => {
    if (!cartLines.length) {
      toast.error("Cart is empty");
      return;
    }
    setBusyAction("sell");
    try {
      const r = await ownerFetch("/api/owner/canteen", {
        method: "POST",
        body: JSON.stringify({ action: "sell", lines: cartLines.map((l) => ({ itemId: l.item.id, qty: l.qty })), paymentMethod: pay }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Sale failed");
        return;
      }
      toast.success(`Sale ${d.ref} complete`, { description: `${bdt(d.total)} collected • profit ${bdt(d.profit)}` });
      setCart({});
      load();
    } finally {
      setBusyAction(null);
    }
  };

  const openEdit = (item: Item | null) => {
    setEditor(item ? { kind: "edit", item } : { kind: "add" });
    setFName(item?.name ?? "");
    setFCat(item?.category ?? "DRINK");
    setFEmoji(item?.emoji ?? "🥤");
    setFCost(item ? String(item.costPrice) : "");
    setFPrice(item ? String(item.salePrice) : "");
    setFStock(item ? String(item.stock) : "-1");
  };

  const saveItem = async () => {
    if (!fName.trim() || !(Number(fPrice) > 0)) {
      toast.error("Name and sale price are required");
      return;
    }
    setBusyAction("save-item");
    try {
      const body = editItem
        ? { action: "updateItem", id: editItem.id, name: fName, category: fCat, emoji: fEmoji, costPrice: Number(fCost) || 0, salePrice: Number(fPrice), stock: Number(fStock) }
        : { action: "addItem", name: fName, category: fCat, emoji: fEmoji, costPrice: Number(fCost) || 0, salePrice: Number(fPrice), stock: Number(fStock) };
      const r = await ownerFetch("/api/owner/canteen", {
        method: "POST",
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Could not save item");
        return;
      }
      toast.success(editItem ? "Item updated" : "Item added to the menu");
      setEditor({ kind: "closed" });
      load();
    } finally {
      setBusyAction(null);
    }
  };

  const toggleItem = async (item: Item) => {
    await ownerFetch("/api/owner/canteen", {
      method: "POST",
      body: JSON.stringify({ action: "updateItem", id: item.id, active: !item.active }),
    });
    load();
  };

  const deleteItem = async (item: Item) => {
    const r = await ownerFetch("/api/owner/canteen", {
      method: "POST",
      body: JSON.stringify({ action: "deleteItem", id: item.id }),
    });
    const d = await r.json();
    if (d.archived) toast.info("Item has past sales — archived instead of deleted");
    else toast.success("Item removed");
    load();
  };

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        {canteenQ.state.phase === "error" ? (
          <>
            <p className="text-[13px] font-bold text-[#e5484d]">Could not load the food corner.</p>
            <button onClick={canteenQ.reload} className="ad-btn ad-btn-ghost ad-btn-sm">Try again</button>
          </>
        ) : (
          <Loader2 className="h-7 w-7 animate-spin text-[#C2C2BE]" />
        )}
      </div>
    );
  }

  const t = data.today;
  const l30 = data.last30;

  return (
    <div className="space-y-4">
      {/* poster hero — the dashboard's navy artwork card, with the snack wing */}
      <div className="ad-hero relative overflow-hidden">
        <div className="relative z-[1] p-5 sm:p-7 lg:pr-[310px]">
          <div aria-hidden className="ad-hero-lines" />
          <div className="relative">
            <div className="ad-eyebrow">Food corner · venue POS</div>
            <h2 className="fc-display uppercase text-white leading-[0.92] mt-2 text-[2rem] sm:text-[2.7rem]">
              Tap. Bill.<br /><span className="inline-block sm:ml-12">Profit.</span>
            </h2>
            <p className="mt-2 max-w-md text-[13px] font-semibold text-[#C2C2BE]">
              Every drink, snack and jersey you ring up files its own cost and margin into the P&amp;L — no end-of-day math.
            </p>
          </div>
          <div className="relative mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Today&rsquo;s profit</div>
              <div className="ad-display text-4xl sm:text-[3rem] mt-1 text-white">{bdt(t.profit)}</div>
              <div className="text-[12px] font-bold mt-1 text-[#97FCC1]">{t.marginPct}% margin after stock cost · {t.count} transactions</div>
            </div>
            <div className="flex flex-wrap gap-6">
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Today&rsquo;s sales</div>
                <div className="text-lg font-extrabold mt-1 text-white">{bdt(t.total)}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">30-day revenue</div>
                <div className="text-lg font-extrabold mt-1 text-white">{bdt(l30.total)}</div>
                <div className="text-[11px] font-bold mt-0.5 text-white/60">{l30.count} sales · stock cost {bdt(l30.cost)}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">30-day profit</div>
                <div className="text-lg font-extrabold mt-1 text-[#97FCC1]">{bdt(l30.profit)}</div>
                <div className="text-[11px] font-bold mt-0.5 text-white/60">{l30.marginPct}% avg margin</div>
              </div>
            </div>
          </div>
        </div>
        <div className="ad-hero-wing hidden md:block w-[290px]">
          <img src="/snack-pack.png" alt="" width={864} height={1152} />
          <div className="ad-hero-wing-fade" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        {/* POS */}
        <div className="ad-card p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="ad-card-hd flex items-center gap-1.5"><ShoppingCart className="h-4 w-4 text-[#C2C2BE]" /> Sale point — tap to bill</h3>
            <div className="ad-seg">
              {CATS.map((c) => (
                <button key={c.id} onClick={() => setCat(c.id)} data-active={cat === c.id} className="ad-seg-btn flex items-center gap-1">
                  <c.icon className="h-3 w-3" /> {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto ad-scroll pr-1">
            {items.map((item) => {
              const soldOut = item.stock === 0;
              const img = itemImg(item.name);
              return (
                <button
                  key={item.id}
                  onClick={() => !soldOut && addCart(item)}
                  disabled={soldOut}
                  className={`group relative overflow-hidden text-left rounded-[4px] border transition-all active:scale-[0.97] ${
                    soldOut
                      ? "border-[#262626] bg-[#131313] opacity-45 cursor-not-allowed"
                      : "border-[#2E2E2E] bg-[#131313] hover:border-[rgba(7,244,104,0.6)]"
                  }`}
                >
                  {/* blurred product photo behind the navy ink — the dish glows through */}
                  {img && (
                    <>
                      <img
                        src={img}
                        alt=""
                        aria-hidden
                        loading="lazy"
                        draggable={false}
                        className={`pointer-events-none absolute inset-0 h-full w-full object-cover scale-[1.28] blur-[6px] saturate-[1.15] opacity-95 transition-transform duration-500 group-hover:scale-[1.36] ${soldOut ? "grayscale" : ""}`}
                      />
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(12,12,12,0.22)_0%,rgba(23,26,41,0.42)_52%,rgba(12,12,12,0.88)_100%)]"
                      />
                    </>
                  )}
                  <div className="relative p-3">
                    <div className="flex items-start justify-between gap-1">
                      <span className="w-9 h-9 rounded-[4px] bg-[#0C0C0C]/80 backdrop-blur-[2px] ring-1 ring-[rgba(255,255,255,0.08)] grid place-items-center text-[#07F468] shrink-0">
                        {(() => { const Ic = itemIcon(item); return <Ic className="h-4.5 w-4.5" />; })()}
                      </span>
                      {item.stock >= 0 && <span className={`ad-chip ad-chip-solid ${item.stock <= 5 ? "ad-chip-amber" : "ad-chip-lime"}`}>{soldOut ? "out" : `${item.stock} left`}</span>}
                    </div>
                    <div className="mt-1.5 text-[13.5px] font-black text-[#E7E7E3] leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">{item.name}</div>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="text-[15px] font-black text-[#E7E7E3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">{bdt(item.salePrice)}</span>
                      <span className="text-[10.5px] font-bold text-[#C2C2BE]">cost {bdt(item.costPrice)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
            <button onClick={() => openEdit(null)} className="rounded-[4px] border-2 border-dashed border-[#2E2E2E] p-3 text-[12px] font-black text-[#A3A4A0] hover:border-[rgba(7,244,104,0.6)] hover:text-[#97FCC1] flex flex-col items-center justify-center gap-1 min-h-[96px] transition-colors">
              <Plus className="h-5 w-5" /> New menu item
            </button>
          </div>
        </div>

        {/* cart — navy scoreboard poster */}
        <div className="rounded-[4px] bg-[#171A29] text-[#E7E7E3] p-4 border border-[rgba(255,255,255,0.12)] lg:sticky lg:top-32">
          <div className="flex items-center justify-between">
            <h3 className="fc-display text-sm">Current bill</h3>
            {cartLines.length > 0 && (
              <button onClick={() => setCart({})} className="text-[11px] font-bold text-[#A3A4A0] hover:text-[#E7E7E3] transition-colors">clear</button>
            )}
          </div>
          {cartLines.length === 0 ? (
            <div className="mt-6 pb-4 text-center">
              <Receipt className="h-8 w-8 mx-auto text-[#A3A4A0]" />
              <p className="mt-2 text-[13px] font-bold text-[#A3A4A0]">Tap menu items to start a sale</p>
            </div>
          ) : (
            <div className="mt-3 space-y-1.5 max-h-44 overflow-y-auto ad-scroll">
              {cartLines.map((l) => (
                <div key={l.item.id} className="flex items-center gap-2 bg-[rgba(255,255,255,0.06)] rounded-[4px] px-2 py-1.5">
                  <span className="w-6 h-6 rounded-[4px] bg-[rgba(7,244,104,0.14)] grid place-items-center text-[#07F468] shrink-0">
                    {(() => { const Ic = itemIcon(l.item); return <Ic className="h-3 w-3" />; })()}
                  </span>
                  <span className="text-[12px] font-bold flex-1 min-w-0 truncate">{l.item.name}</span>
                  <button onClick={() => decCart(l.item.id)} aria-label={`Remove one ${l.item.name}`} className="w-5 h-5 rounded-full bg-[rgba(255,255,255,0.1)] flex items-center justify-center hover:bg-[rgba(255,255,255,0.28)]"><Minus className="h-3 w-3" /></button>
                  <span className="text-[13px] font-black w-4 text-center">{l.qty}</span>
                  <button onClick={() => addCart(l.item)} aria-label={`Add one ${l.item.name}`} className="w-5 h-5 rounded-full bg-[rgba(255,255,255,0.1)] flex items-center justify-center hover:bg-[#07F468] hover:text-[#0C0C0C]"><Plus className="h-3 w-3" /></button>
                  <span className="text-[12px] font-black w-12 text-right text-[#E7E7E3]">{bdt(l.item.salePrice * l.qty)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-1 text-[12px] font-bold text-[#C2C2BE]">
            <div className="flex justify-between"><span>Stock cost</span><span>{bdt(cartCost)}</span></div>
            <div className="flex justify-between text-[#97FCC1]"><span>Profit on this bill</span><span>{bdt(cartProfit)}</span></div>
          </div>

          <div className="mt-2 pt-2 border-t border-[rgba(255,255,255,0.14)] flex items-baseline justify-between">
            <span className="text-[12px] font-black uppercase tracking-wider text-white/70">Collect</span>
            <span className="ad-display text-2xl text-white">{bdt(cartTotal)}</span>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {PAY_METHODS.map((m) => {
              const Mark = PAY_MARKS[m.id];
              return (
                <button key={m.id} onClick={() => setPay(m.id)} aria-pressed={pay === m.id}
                  className={`rounded-[4px] py-2 text-[11px] font-black flex flex-col items-center gap-0.5 transition-colors ${pay === m.id ? "bg-[#07F468] text-[#0C0C0C]" : "bg-[rgba(255,255,255,0.08)] text-[#C2C2BE] hover:bg-[rgba(255,255,255,0.16)]"}`}>
                  {Mark ? <Mark className="h-[18px] w-8" /> : <m.icon className="h-3.5 w-3.5" />} {m.label}
                </button>
              );
            })}
          </div>

          <button onClick={sell} disabled={busy || !cartLines.length} className="ad-btn ad-btn-lime mt-3 w-full h-11">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />} Complete sale
          </button>
        </div>
      </div>

      {/* menu manager */}
      <div className="ad-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#262626] flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="ad-card-hd">Menu &amp; stock manager</h3>
            <p className="text-[12px] font-semibold text-[#A3A4A0]">Cost price drives profit; sale price is what guests pay. Stock −1 = unlimited.</p>
          </div>
          <button onClick={() => openEdit(null)} className="ad-btn ad-btn-navy ad-btn-sm"><Plus className="h-3.5 w-3.5" /> Add item</button>
        </div>
        <div className="overflow-x-auto ad-scroll max-h-[26rem] overflow-y-auto">
          <table className="ad-table min-w-[700px]">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="text-left">Item</th>
                <th>Category</th>
                <th className="text-right">Cost ৳</th>
                <th className="text-right">Price ৳</th>
                <th className="text-right">Margin</th>
                <th>Stock</th>
                <th className="text-right">Sold (30d)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const sold = l30.topItems.find((x) => x.id === item.id);
                const margin = item.salePrice > 0 ? Math.round(((item.salePrice - item.costPrice) / item.salePrice) * 100) : 0;
                return (
                  <tr key={item.id} className={item.active ? "" : "opacity-40"}>
                    <td className="px-3">
                      <div className="font-black text-[#E7E7E3] flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-[#131313] grid place-items-center text-[#07F468] shrink-0">
                          {(() => { const Ic = itemIcon(item); return <Ic className="h-3 w-3" />; })()}
                        </span>
                        {item.name}
                      </div>
                      {!item.active && <span className="ad-chip ad-chip-white mt-0.5">archived</span>}
                    </td>
                    <td className="text-center text-[#C2C2BE] font-bold">{item.category}</td>
                    <td className="text-right font-mono text-[#C2C2BE]">{bdt(item.costPrice)}</td>
                    <td className="text-right font-black text-[#E7E7E3]">{bdt(item.salePrice)}</td>
                    <td className={`text-right font-black ${margin >= 45 ? "text-[#07F468]" : margin >= 25 ? "text-[#e3c078]" : "text-[#e5484d]"}`}>{margin}%</td>
                    <td className="text-center font-bold text-[#A3A4A0]">{item.stock < 0 ? "∞" : item.stock}</td>
                    <td className="text-right font-bold text-[#97FCC1]">{sold ? sold.qty : "—"}</td>
                    <td>
                      <div className="flex items-center gap-1.5 justify-end">
                        <Switch checked={item.active} onCheckedChange={() => toggleItem(item)} aria-label={`Toggle ${item.name}`} className="ad-switch" />
                        <button onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`} className="px-1.5 py-1 rounded-[4px] hover:bg-[rgba(255,255,255,0.08)] text-[#C2C2BE] text-[11px] font-black">EDIT</button>
                        <button onClick={() => deleteItem(item)} aria-label={`Delete ${item.name}`} className="p-1.5 rounded-full hover:bg-[rgba(229,72,77,0.16)] text-[#A3A4A0] hover:text-[#e5484d]"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* top sellers */}
      {l30.topItems.length > 0 && (
        <div className="ad-card p-4">
          <h3 className="ad-card-hd flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-[#C2C2BE]" /> Best sellers — last 30 days</h3>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {l30.topItems.map((i, idx) => (
              <div key={i.id} className="flex items-center gap-2.5 rounded-[4px] bg-[#131313] border border-[#262626] px-3 py-2">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-black shrink-0 ${idx === 0 ? "bg-[#07F468] text-[#0C0C0C]" : "bg-[#131313] text-[#97FCC1]"}`}>{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-black text-[#E7E7E3] truncate">{i.name}</div>
                  <div className="text-[11px] font-bold text-[#A3A4A0]">{i.qty} sold • revenue {bdt(i.revenue)}</div>
                </div>
                <div className="text-[13px] font-black text-[#07F468] shrink-0">{bdt(i.profit)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* add / edit dialog */}
      <Dialog open={menuOpen} onOpenChange={(o) => { if (!o) setEditor({ kind: "closed" }); }}>
        <DialogContent className="ad-dialog max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#E7E7E3]">{editItem ? "Edit menu item" : "New menu item"}</DialogTitle>
            <DialogDescription className="text-[#C2C2BE]">Set cost vs sale price — the margin feeds straight into your P&amp;L.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-[64px_1fr] gap-2.5">
              <div>
                <Label htmlFor="f-emoji" className="ad-label">Icon</Label>
                <Input id="f-emoji" value={fEmoji} onChange={(e) => setFEmoji(e.target.value)} className="ad-input mt-1 text-center text-lg" />
              </div>
              <div>
                <Label htmlFor="f-name" className="ad-label">Name *</Label>
                <Input id="f-name" value={fName} onChange={(e) => setFName(e.target.value)} placeholder="e.g. Borhani (250ml)" className="ad-input mt-1" />
              </div>
            </div>
            <div>
              <Label className="ad-label">Category</Label>
              <div className="grid grid-cols-3 gap-1.5 mt-1">
                {CATS.map((c) => (
                  <button key={c.id} onClick={() => setFCat(c.id)} aria-pressed={fCat === c.id}
                    className={`rounded-[4px] py-2 text-[12px] font-black flex flex-col items-center gap-0.5 transition-colors ${fCat === c.id ? "bg-[#07F468] text-[#0C0C0C]" : "bg-[#131313] text-[#C2C2BE] border border-[#2E2E2E] hover:bg-[#161616]"}`}>
                    <c.icon className="h-4 w-4" /> {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <Label htmlFor="f-cost" className="ad-label">Cost ৳</Label>
                <Input id="f-cost" value={fCost} onChange={(e) => setFCost(e.target.value)} inputMode="decimal" className="ad-input mt-1" />
              </div>
              <div>
                <Label htmlFor="f-price" className="ad-label">Price ৳ *</Label>
                <Input id="f-price" value={fPrice} onChange={(e) => setFPrice(e.target.value)} inputMode="decimal" className="ad-input mt-1" />
              </div>
              <div>
                <Label htmlFor="f-stock" className="ad-label">Stock</Label>
                <Input id="f-stock" value={fStock} onChange={(e) => setFStock(e.target.value)} inputMode="numeric" className="ad-input mt-1" />
              </div>
            </div>
            {Number(fPrice) > 0 && (
              <div className="text-[12px] font-bold bg-[rgba(7,244,104,0.1)] border border-[rgba(7,244,104,0.3)] text-[#97FCC1] rounded-[4px] p-2.5">
                Margin: <b>{bdt(Number(fPrice) - (Number(fCost) || 0))}</b> per unit ({Math.round(((Number(fPrice) - (Number(fCost) || 0)) / Number(fPrice)) * 100)}%)
              </div>
            )}
            <button onClick={saveItem} disabled={busy} className="ad-btn ad-btn-lime w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {editItem ? "Save changes" : "Add to menu"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
