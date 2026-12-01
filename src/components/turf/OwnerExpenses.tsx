"use client";

// Expense management — control-room edition: CA-enforced buckets
// (Running / Managing / Upgrade), receipt attachments, CapEx amortization
// helper, and recurring templates.

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, Paperclip, Trash2, Repeat, Eye, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { bdt, CATEGORY_META, niceDate } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";
import { useAsyncData, asyncData, asyncBooting } from "@/state/use-async-data";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/state";

interface Expense {
  id: string; date: string; category: string; title: string; notes?: string | null;
  amount: number; taxAmount: number; vendorName?: string | null; vendorTaxId?: string | null;
  paymentMode: string; assetClass?: string | null; usefulLife?: number | null; annualDep?: number | null;
  receiptName?: string | null; receiptData?: string | null; fromTemplate?: string | null;
}
interface Template {
  id: string; title: string; category: string; amount: number; vendorName?: string | null;
  vendorTaxId?: string | null; paymentMode: string; assetClass?: string | null;
  usefulLife?: number | null; active: boolean; lastApplied?: string | null;
}

const ASSET_CLASSES = ["Electrical Equipment", "Synthetic Surface", "Building Improvements", "Sports Machinery", "Furniture & Fixtures", "Other"];

export function AddExpenseDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const today = new Date(Date.now() + 360 * 60_000).toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<ExpenseCategory>("RUNNING");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [taxAmount, setTaxAmount] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [vendorTaxId, setVendorTaxId] = useState("");
  const [paymentMode, setPaymentMode] = useState<"BANK" | "CASH" | "CARD">("BANK");
  const [assetClass, setAssetClass] = useState<string>(ASSET_CLASSES[0]);
  const [usefulLife, setUsefulLife] = useState("5");
  const [receiptName, setReceiptName] = useState("");
  const [receiptData, setReceiptData] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const amt = Number(amount) || 0;
  const annualDep = category === "UPGRADE" && usefulLife ? amt / Number(usefulLife) : 0;

  const reset = () => {
    setDate(today); setCategory("RUNNING"); setTitle(""); setAmount(""); setTaxAmount("");
    setVendorName(""); setVendorTaxId(""); setPaymentMode("BANK");
    setReceiptName(""); setReceiptData(""); setNotes("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) {
      toast.error("Receipt must be under 2MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptData(String(reader.result));
      setReceiptName(f.name);
    };
    reader.readAsDataURL(f);
  };

  const save = async () => {
    if (!title.trim() || !amt) {
      toast.error("Title and amount are required");
      return;
    }
    if (category === "UPGRADE" && (!usefulLife || Number(usefulLife) < 1)) {
      toast.error("CapEx needs a useful life (years) for depreciation");
      return;
    }
    setSaving(true);
    try {
      const r = await ownerFetch("/api/owner/expenses", {
        method: "POST",
        body: JSON.stringify({ date, category, title, amount: amt, taxAmount, vendorName, vendorTaxId, paymentMode, assetClass: category === "UPGRADE" ? assetClass : undefined, usefulLife: category === "UPGRADE" ? usefulLife : undefined, receiptName, receiptData, notes }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Could not save expense");
        return;
      }
      toast.success("Expense logged", { description: `${CATEGORY_META[category].label} • ${bdt(amt)} — filed for the CA automatically` });
      reset();
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="ad-dialog max-w-lg max-h-[92vh] overflow-y-auto ad-scroll">
        <DialogHeader>
          <DialogTitle className="text-[#E7E7E3]">Log an expense</DialogTitle>
          <DialogDescription className="text-[#C2C2BE]">Every outgoing cash flow is enforced into one of three CA accounting buckets (PRD §5.2).</DialogDescription>
        </DialogHeader>
        <div className="space-y-3.5">
          {/* category */}
          <div className="grid grid-cols-3 gap-2">
            {EXPENSE_CATEGORIES.map((c) => (
              <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c}
                className={`rounded-[4px] p-2.5 text-left transition-all ${category === c ? "bg-[#07F468] text-[#0C0C0C]" : "bg-[#131313] border border-[#2E2E2E] text-[#C2C2BE] hover:bg-[#161616]"}`}>
                <div className="text-[13px] font-black">{CATEGORY_META[c].label}</div>
                <div className="text-[10.5px] leading-tight mt-0.5 font-semibold opacity-75">{CATEGORY_META[c].treatment}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <Label htmlFor="e-date" className="ad-label">Date</Label>
              <Input id="e-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="ad-input mt-1" />
            </div>
            <div>
              <Label htmlFor="e-amt" className="ad-label">Amount (৳) *</Label>
              <Input id="e-amt" value={amount} onChange={(e) => { setAmount(e.target.value); if (taxAmount === "") setTaxAmount(String(Math.round(Number(e.target.value) * 0.18 * 100) / 100)); }} inputMode="decimal" placeholder="e.g. 2500" className="ad-input mt-1" />
            </div>
          </div>
          <div>
            <Label htmlFor="e-title" className="ad-label">What was it for? *</Label>
            <Input id="e-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={category === "UPGRADE" ? "e.g. LED floodlight towers" : category === "MANAGING" ? "e.g. Groundskeeper salary" : "e.g. Floodlight electricity"} className="ad-input mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <Label htmlFor="e-tax" className="ad-label">Tax component (VAT ৳)</Label>
              <Input id="e-tax" value={taxAmount} onChange={(e) => setTaxAmount(e.target.value)} inputMode="decimal" className="ad-input mt-1" />
            </div>
            <div>
              <Label className="ad-label">Payment mode</Label>
              <Select value={paymentMode} onValueChange={(v) => setPaymentMode(v as "BANK" | "CASH" | "CARD")}>
                <SelectTrigger className="ad-select-trigger mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="ad-select-content">
                  <SelectItem className="ad-select-item" value="BANK">Bank transfer</SelectItem>
                  <SelectItem className="ad-select-item" value="CASH">Cash</SelectItem>
                  <SelectItem className="ad-select-item" value="CARD">Card</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <Label htmlFor="e-vendor" className="ad-label">Vendor name</Label>
              <Input id="e-vendor" value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="e.g. DESCO" className="ad-input mt-1" />
            </div>
            <div>
              <Label htmlFor="e-gst" className="ad-label">Vendor VAT / Tax ID</Label>
              <Input id="e-gst" value={vendorTaxId} onChange={(e) => setVendorTaxId(e.target.value)} placeholder="BIN-XXXXXXXXXX-XXXX" className="ad-input mt-1" />
            </div>
          </div>

          {category === "UPGRADE" && (
            <div className="ad-note-blue rounded-[4px] p-3 space-y-2.5">
              <div className="text-[13px] font-black">CapEx amortization helper</div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <Label className="ad-label">Asset class</Label>
                  <Select value={assetClass} onValueChange={setAssetClass}>
                    <SelectTrigger className="ad-select-trigger mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent className="ad-select-content">
                      {ASSET_CLASSES.map((a) => <SelectItem key={a} className="ad-select-item" value={a}>{a}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="e-life" className="ad-label">Useful life (years)</Label>
                  <Input id="e-life" value={usefulLife} onChange={(e) => setUsefulLife(e.target.value)} inputMode="numeric" className="ad-input mt-1" />
                </div>
              </div>
              {annualDep > 0 && (
                <div className="text-[11px] font-semibold bg-black/25 rounded-[4px] p-2">
                  Annual depreciation (straight line): <b>{bdt(annualDep, { decimals: true })}</b> / year → auto-populates the CA Fixed Asset Schedule.
                </div>
              )}
            </div>
          )}

          {/* receipt upload */}
          <div>
            <Label className="ad-label">Receipt / invoice (photo or PDF)</Label>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
            <button onClick={() => fileRef.current?.click()} className="mt-1 w-full border border-dashed border-[#2E2E2E] rounded-[4px] p-3 text-[13px] font-bold text-[#C2C2BE] hover:border-[rgba(7,244,104,0.6)] hover:text-[#97FCC1] transition-colors flex items-center justify-center gap-1.5">
              {receiptData ? (<><Paperclip className="h-3.5 w-3.5 text-[#9cc3f7]" /> {receiptName} attached</>) : (<><ImageIcon className="h-3.5 w-3.5" /> Snap or attach a receipt (max 2MB)</>)}
            </button>
          </div>

          <button onClick={save} disabled={saving} className="ad-btn ad-btn-lime w-full h-11">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save expense
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function ExpensesPanel({ refreshTick, onAdd }: { refreshTick: number; onAdd: () => void }) {
  const [filter, setFilter] = useState<"ALL" | ExpenseCategory>("ALL");
  const [month, setMonth] = useState<string>("");
  const [viewReceipt, setViewReceipt] = useState<Expense | null>(null);
  const [tplOpen, setTplOpen] = useState(false);
  const [tTitle, setTTitle] = useState("");
  const [tAmount, setTAmount] = useState("");
  const [tCategory, setTCategory] = useState<ExpenseCategory>("MANAGING");
  const [tMode, setTMode] = useState<"BANK" | "CASH" | "CARD">("BANK");
  const [tSaving, setTSaving] = useState(false);

  // async data machines — the old load() had no error state (failed fetches
  // left a stale/empty list with no signal); retry is now built in
  const expensesQ = useAsyncData<Expense[]>(async () => {
    const q = new URLSearchParams();
    if (filter !== "ALL") q.set("category", filter);
    if (month) q.set("month", month);
    const r = await ownerFetch(`/api/owner/expenses?${q}`);
    if (!r.ok) throw new Error("Could not load expenses");
    const d = await r.json();
    return (d.expenses ?? []) as Expense[];
  }, [filter, month, refreshTick]);

  const templatesQ = useAsyncData<Template[]>(async () => {
    const r = await ownerFetch("/api/owner/recurring");
    if (!r.ok) throw new Error("Could not load recurring templates");
    const d = await r.json();
    return (d.templates ?? []) as Template[];
  }, [refreshTick]);

  // same variable names the JSX always used
  const expenses = asyncData(expensesQ.state) ?? [];
  const templates = asyncData(templatesQ.state) ?? [];
  const loading = asyncBooting(expensesQ.state);

  const deleteExpense = async (e: Expense) => {
    const r = await ownerFetch(`/api/owner/expenses/${e.id}`, { method: "DELETE" });
    if (r.ok) {
      toast.success("Expense removed");
      expensesQ.reload();
    } else toast.error("Could not remove");
  };

  const addTemplate = async () => {
    if (!tTitle.trim() || !Number(tAmount)) {
      toast.error("Template needs a title and amount");
      return;
    }
    setTSaving(true);
    try {
      const r = await ownerFetch("/api/owner/recurring", {
        method: "POST",
        body: JSON.stringify({ title: tTitle, category: tCategory, amount: Number(tAmount), paymentMode: tMode }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Could not save template");
        return;
      }
      toast.success("Recurring template added", { description: "Auto-populates on the 1st of every month." });
      setTTitle(""); setTAmount("");
      setTplOpen(false);
      templatesQ.reload();
    } finally {
      setTSaving(false);
    }
  };

  const toggleTemplate = async (t: Template) => {
    await ownerFetch(`/api/owner/recurring/${t.id}`, { method: "PATCH", body: JSON.stringify({ active: !t.active }) });
    templatesQ.reload();
  };

  const deleteTemplate = async (t: Template) => {
    await ownerFetch(`/api/owner/recurring/${t.id}`, { method: "DELETE" });
    toast.success("Template deleted");
    templatesQ.reload();
  };

  const totals = expenses.reduce<Record<string, number>>((a, e) => { a[e.category] = (a[e.category] ?? 0) + e.amount; return a; }, {});
  const totalAll = (totals.RUNNING ?? 0) + (totals.MANAGING ?? 0) + (totals.UPGRADE ?? 0);

  return (
    <div className="space-y-5">
      {/* Expense ledger */}
      <div className="space-y-3">
        {/* poster hero — the ledger as a scoreboard */}
        <div className="ad-hero relative overflow-hidden">
          <div className="relative z-[1] p-5 sm:p-7">
            <div aria-hidden className="ad-hero-lines" />
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="ad-eyebrow">Expenses · CA buckets</div>
                <h2 className="fc-display uppercase text-white leading-[0.92] mt-2 text-[2rem] sm:text-[2.7rem]">
                  Expense<br /><span className="inline-block sm:ml-12">ledger</span>
                </h2>
                <p className="mt-2 max-w-md text-[13px] font-semibold text-[#C2C2BE]">
                  Every outgoing taka filed for the CA — receipts, vendor VAT IDs and straight-line CapEx depreciation included.
                </p>
              </div>
              <button onClick={onAdd} className="btn-fc btn-fc-solid h-10 px-5 text-[13px] shrink-0">
                <Plus className="h-4 w-4" /> Add expense
              </button>
            </div>
            <div className="relative mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Total filed</div>
                <div className="ad-display text-4xl sm:text-[3rem] mt-1 text-white">{bdt(totalAll)}</div>
                <div className="text-[11px] font-bold mt-1 text-white/70">across {expenses.length} entries in this view</div>
              </div>
              <div className="flex flex-wrap gap-6">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Running · CoGS</div>
                  <div className="text-lg font-extrabold mt-1 text-[#e3c078]">{bdt(totals.RUNNING ?? 0)}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Managing · OpEx</div>
                  <div className="text-lg font-extrabold mt-1 text-[#9cc3f7]">{bdt(totals.MANAGING ?? 0)}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-white/70">Upgrade · CapEx</div>
                  <div className="text-lg font-extrabold mt-1 text-[#97FCC1]">{bdt(totals.UPGRADE ?? 0)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="ad-seg" role="group" aria-label="Category filter">
            {(["ALL", "RUNNING", "MANAGING", "UPGRADE"] as const).map((c) => (
              <button key={c} onClick={() => setFilter(c)} data-active={filter === c} className="ad-seg-btn">
                {c === "ALL" ? "All" : CATEGORY_META[c].label}
              </button>
            ))}
          </div>
          <div className="w-36 shrink-0"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="ad-input w-full h-8 text-[13px]" /></div>
          {month && <button onClick={() => setMonth("")} className="text-[13px] font-bold text-[#A3A4A0] hover:text-[#E7E7E3]">Clear</button>}
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[#C2C2BE]" /></div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-12 text-sm font-semibold text-[#A3A4A0]">No expenses found for this filter.</div>
        ) : (
          <div className="ad-card overflow-hidden">
            <div className="overflow-x-auto ad-scroll max-h-[26rem] overflow-y-auto">
              <table className="ad-table min-w-[640px]">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="text-left">Date</th>
                    <th className="text-left">Item</th>
                    <th className="text-left">Category</th>
                    <th className="text-left">Vendor</th>
                    <th className="text-right">Amount</th>
                    <th className="text-left">Mode</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap text-[#C2C2BE]">{e.date.slice(5)}</td>
                      <td>
                        <div className="font-bold text-[#E7E7E3]">{e.title}</div>
                        {e.fromTemplate && <span className="ad-chip ad-chip-blue mt-0.5"><Repeat className="h-2.5 w-2.5" />recurring</span>}
                      </td>
                      <td><span className={`ad-chip ${e.category === "RUNNING" ? "ad-chip-amber" : e.category === "MANAGING" ? "ad-chip-blue" : "ad-chip-lime"}`}>{CATEGORY_META[e.category]?.label}</span></td>
                      <td className="text-[#C2C2BE]">{e.vendorName || "—"}{e.vendorTaxId && <div className="text-[10.5px] text-[#A3A4A0] font-mono">{e.vendorTaxId}</div>}</td>
                      <td className="text-right font-black text-[#E7E7E3] whitespace-nowrap">{bdt(e.amount)}</td>
                      <td className="text-[#C2C2BE]">{e.paymentMode}</td>
                      <td>
                        <div className="flex items-center gap-1 justify-end">
                          {(e.receiptData || e.receiptName) && (
                            <button onClick={() => setViewReceipt(e)} aria-label="View receipt" className="p-1.5 rounded-full hover:bg-[rgba(255,255,255,0.08)] text-[#9cc3f7]"><Eye className="h-3.5 w-3.5" /></button>
                          )}
                          <button onClick={() => deleteExpense(e)} aria-label="Delete expense" className="p-1.5 rounded-full hover:bg-[rgba(229,72,77,0.16)] text-[#A3A4A0] hover:text-[#e5484d]"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Recurring templates */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="fc-display text-[1.1rem] text-white">Recurring cost automation</h2>
            <p className="text-[13px] font-semibold text-[#A3A4A0]">Auto-populates on the 1st of every month (e.g. salary, lease).</p>
          </div>
          <button onClick={() => setTplOpen(true)} className="ad-btn ad-btn-ghost !text-[#C2C2BE] hover:!text-[#E7E7E3]"><Repeat className="h-4 w-4" /> New template</button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {templates.map((t) => (
            <div key={t.id} className="ad-card-flat p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[15px] font-black text-[#E7E7E3] truncate">{t.title}</div>
                <div className="text-[12px] font-semibold text-[#A3A4A0]">
                  {bdt(t.amount)} • {CATEGORY_META[t.category]?.label} • {t.paymentMode}
                  {t.lastApplied && <span className="text-[#A3A4A0]"> • applied {t.lastApplied}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Switch checked={t.active} onCheckedChange={() => toggleTemplate(t)} aria-label="Toggle template" className="ad-switch" />
                <button onClick={() => deleteTemplate(t)} aria-label="Delete template" className="p-1.5 rounded-full hover:bg-[rgba(229,72,77,0.16)] text-[#A3A4A0] hover:text-[#e5484d]"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
          {templates.length === 0 && <p className="text-[13px] font-semibold text-[#A3A4A0]">No templates yet — add one for salary, lease or security.</p>}
        </div>
      </div>

      {/* receipt viewer */}
      <Dialog open={!!viewReceipt} onOpenChange={(o) => !o && setViewReceipt(null)}>
        <DialogContent className="ad-dialog max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#E7E7E3]">{viewReceipt?.title}</DialogTitle>
            <DialogDescription className="text-[#C2C2BE]">{viewReceipt && `${niceDate(viewReceipt.date)} • ${bdt(viewReceipt.amount)} • ${viewReceipt.vendorName ?? "—"}`}</DialogDescription>
          </DialogHeader>
          {viewReceipt?.receiptData ? (
            viewReceipt.receiptData.startsWith("data:application/pdf") ? (
              <a href={viewReceipt.receiptData} download={viewReceipt.receiptName ?? "receipt.pdf"} className="text-sm font-bold text-[#07F468] underline">Download PDF receipt</a>
            ) : (
              <img src={viewReceipt.receiptData} alt={`Receipt for ${viewReceipt.title}`} className="rounded-[4px] max-h-[50vh] object-contain" />
            )
          ) : (
            <p className="text-sm font-semibold text-[#A3A4A0]">No receipt file attached.</p>
          )}
        </DialogContent>
      </Dialog>

      {/* new template dialog */}
      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        <DialogContent className="ad-dialog max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#E7E7E3]">New recurring template</DialogTitle>
            <DialogDescription className="text-[#C2C2BE]">Auto-populates as an expense on the 1st of each month.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="t-title" className="ad-label">Title *</Label>
              <Input id="t-title" value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="e.g. Groundskeeper salary" className="ad-input mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label htmlFor="t-amt" className="ad-label">Amount (৳) *</Label>
                <Input id="t-amt" value={tAmount} onChange={(e) => setTAmount(e.target.value)} inputMode="decimal" className="ad-input mt-1" />
              </div>
              <div>
                <Label className="ad-label">Category</Label>
                <Select value={tCategory} onValueChange={(v) => setTCategory(v as "RUNNING" | "MANAGING" | "UPGRADE")}>
                  <SelectTrigger className="ad-select-trigger mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="ad-select-content">
                    <SelectItem className="ad-select-item" value="RUNNING">Running (CoGS)</SelectItem>
                    <SelectItem className="ad-select-item" value="MANAGING">Managing (OpEx)</SelectItem>
                    <SelectItem className="ad-select-item" value="UPGRADE">Upgrade (CapEx)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="ad-label">Payment mode</Label>
              <Select value={tMode} onValueChange={(v) => setTMode(v as "BANK" | "CASH" | "CARD")}>
                <SelectTrigger className="ad-select-trigger mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="ad-select-content">
                  <SelectItem className="ad-select-item" value="BANK">Bank transfer</SelectItem>
                  <SelectItem className="ad-select-item" value="CASH">Cash</SelectItem>
                  <SelectItem className="ad-select-item" value="CARD">Card</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <button onClick={addTemplate} disabled={tSaving} className="ad-btn ad-btn-ghost w-full !text-[#C2C2BE] hover:!text-[#E7E7E3]">
              {tSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Repeat className="h-4 w-4" />} Save template
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
