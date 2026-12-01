"use client";

// Admin portal shell — "KickOff Control Room": secure login → tabbed suite
// (Dashboard / Schedule / Pricing / Food Corner / Calculator / Expenses /
// Reports) in a dark navy command-center theme. Desktop gets a sidebar,
// mobile gets a scrollable bottom nav + quick-action FAB. The admin runs the
// whole venue: slots, dynamic pricing, POS and P&L.

import { useCallback, useEffect, useReducer, useState } from "react";
import {
  Loader2, LogOut, ArrowLeft, Lock, Plus, UserPlus, X, ShieldCheck, UtensilsCrossed, Calculator,
  LayoutDashboard, CalendarDays, Tags, Receipt, PieChart, FileBarChart2,
} from "lucide-react";
import { toast } from "sonner";
import { ownerFetch, clearToken } from "@/lib/owner-client";
import { authReducer, initialAuthState, type AuthEvent } from "@/state/auth-flow";
import { AUTH_EXPIRED_EVENT } from "@/lib/boot";
import LoginModal from "./owner/LoginModal";
import DashboardPanel from "./OwnerDashboard";
import SchedulePanel from "./OwnerSchedule";
import ExpensesPanel, { AddExpenseDialog } from "./OwnerExpenses";
import ExportPanel from "./OwnerExport";
import PricingPanel from "./OwnerPricing";
import CanteenPanel from "./OwnerCanteen";
import CalculatorPanel from "./OwnerCalculator";
import "./owner/owner.css";

type Tab = "dashboard" | "schedule" | "pricing" | "canteen" | "calculator" | "expenses" | "export";

const TABS: { id: Tab; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "schedule", label: "Schedule", short: "Slots", icon: CalendarDays },
  { id: "pricing", label: "Pricing", short: "Price", icon: Tags },
  { id: "canteen", label: "Food Corner", short: "Food", icon: UtensilsCrossed },
  { id: "calculator", label: "Calculator", short: "Calc", icon: Calculator },
  { id: "expenses", label: "Expenses", short: "Costs", icon: Receipt },
  { id: "export", label: "Reports", short: "Reports", icon: FileBarChart2 },
];

export default function OwnerView({ onBackToBooking }: { onBackToBooking: () => void }) {
  // auth machine (src/state/auth-flow.ts): checking → signed-out ⇄
  // signed-in. The login popup performs the sign-in and the shell machine
  // only records its outcome — session probes can never sign anyone in.
  const [auth, sendAuth] = useReducer(authReducer, initialAuthState);
  const send = useCallback((e: AuthEvent) => sendAuth(e), []);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [fabOpen, setFabOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [turfName, setTurfName] = useState("Admin Portal");

  const checkSession = useCallback(() => {
    // Resolve to the login screen after 3.5s no matter what — a stalled
    // /session request must never leave the admin staring at a blank void.
    const t = setTimeout(() => send({ type: "WATCHDOG_FIRED" }), 3500);
    ownerFetch("/api/owner/session")
      .then((r) => r.json())
      .then((d: { authenticated?: boolean }) => {
        clearTimeout(t);
        // A stored token that the server no longer recognises (DB reseeded,
        // 12h TTL passed) must be dropped here — otherwise every later call
        // rides a dead credential and 401s for no visible reason.
        if (!d?.authenticated) clearToken();
        send(d?.authenticated ? { type: "SESSION_RESUMED" } : { type: "SESSION_INVALID" });
      })
      .catch(() => {
        clearTimeout(t);
        send({ type: "SESSION_CHECK_FAILED" });
      });
  }, [send]);

  useEffect(() => {
    // The root layout paints the body with the landing theme. On the #owner
    // SPA deep link this component renders inside that body — pin it to the
    // portal's Matchday Noir canvas while mounted, restore on the way out.
    const prevBg = document.body.style.background;
    document.body.style.background = "#151616";
    return () => {
      document.body.style.background = prevBg;
    };
  }, []);

  useEffect(() => {
    checkSession();
    fetch("/api/config").then((r) => r.json()).then((c) => c.turfName && setTurfName(c.turfName));
    const onExpired = () => {
      clearToken();
      send({ type: "SIGNED_OUT" });
      toast.error("Session expired — sign in again");
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [checkSession, send]);

  // The interactive login lives in the POPUP (./owner/LoginModal.tsx) — the
  // shell only flips the machine when the modal has stored a fresh token.
  const logout = async () => {
    clearToken();
    await fetch("/api/owner/logout", { method: "POST" }).catch(() => {});
    send({ type: "SIGNED_OUT" });
  };

  const bumpRefresh = () => setRefreshTick((t) => t + 1);

  // "checking" keeps the SAME popup flow (with a tiny restoring pill in the
  // top bar) — a saved session is validated in the background, and a stalled
  // check flips to "signed-out" after 3.5s. The admin must NEVER stare at a
  // blank void: a signed-out shell is just the night-turf backdrop with the
  // login POPUP sprung over it (user direction: the login page is a popup).
  if (auth.phase !== "signed-in") {
    const checking = auth.phase === "checking";
    return (
      <div className="ad-root min-h-screen flex flex-col">
        {/* blurred night-turf backdrop — the FC27 pattern shared by the
            landing and the book page; panels float on it */}
        <div className="fc-bg" aria-hidden="true">
          <img src="/landing-bg.jpg" alt="" width={1600} height={914} decoding="async" />
          <div className="fc-bg-scrim" />
        </div>
        <div className="p-4 sm:px-6 print-hide flex items-center justify-between gap-3">
          <button onClick={onBackToBooking} className="text-[13px] font-extrabold text-[#C2C2BE] hover:text-[#07F468] flex items-center gap-1.5 transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to booking
          </button>
          {checking && (
            <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#C2C2BE] rounded-[4px] border border-[#2E2E2E] bg-[#131313] px-3 py-1.5">
              <Loader2 className="h-3 w-3 animate-spin" /> Checking saved session…
            </span>
          )}
        </div>
        <div className="flex-1 grid place-items-center px-3 pb-16">
          <p className="flex items-center gap-2 rounded-[4px] border border-white/10 bg-[#0C0C0C]/70 px-4 py-2.5 text-[12px] font-bold text-[#C2C2BE] backdrop-blur">
            <Lock className="h-3.5 w-3.5 text-[#07F468]" /> Control room locked — sign in to continue
          </p>
        </div>
        <LoginModal
          open
          onClose={onBackToBooking}
          onAuthenticated={() => send({ type: "LOGIN_SUCCEEDED" })}
          turfName={turfName}
        />
      </div>
    );
  }

  const activeTab = TABS.find((t) => t.id === tab)!;

  return (
    <div className="ad-root min-h-screen flex flex-col p-2 sm:p-3 lg:p-4 print-hide">
      {/* blurred night-turf backdrop — FC27 pattern, panels float above it */}
      <div className="fc-bg" aria-hidden="true">
        <img src="/landing-bg.jpg" alt="" width={1600} height={914} decoding="async" />
        <div className="fc-bg-scrim" />
      </div>
      {/* ============ white mega-frame (reference layout) ============ */}
      <div className="ad-shell mx-auto w-full max-w-[1440px] flex-1 flex p-2 sm:p-3">
        {/* -------- desktop sidebar: green cards on white -------- */}
        <aside className="ad-side hidden lg:flex flex-col w-60 shrink-0 sticky top-3 h-[calc(100vh-3rem-2rem)] print-hide">
          <div className="ad-brand-chip">
            <img src="/logo-badge.png" alt="KickOff Arena logo" className="w-9 h-9 shrink-0" />
            <button onClick={onBackToBooking} className="min-w-0 text-left group">
              <span className="block fc-display text-[13px] text-white truncate">KickOff Arena</span>
              <span className="block text-[11px] font-bold text-[#C2C2BE] group-hover:text-white transition-colors">← back to booking</span>
            </button>
          </div>

          <div className="ad-side-label mt-5 mb-1.5">Operate</div>
          <nav className="space-y-1.5">
            {TABS.slice(0, 4).map((t) => (
              <button key={t.id} className="ad-side-item" data-active={tab === t.id} onClick={() => setTab(t.id)}>
                <t.icon className="h-4 w-4 shrink-0" /> {t.label}
              </button>
            ))}
          </nav>

          <div className="ad-side-label mt-5 mb-1.5">Finance</div>
          <nav className="space-y-1.5">
            {TABS.slice(4).map((t) => (
              <button key={t.id} className="ad-side-item" data-active={tab === t.id} onClick={() => setTab(t.id)}>
                <t.icon className="h-4 w-4 shrink-0" /> {t.label}
              </button>
            ))}
          </nav>

          <div className="mt-auto space-y-1.5">
            <button onClick={onBackToBooking} className="ad-side-item">
              <ArrowLeft className="h-4 w-4 shrink-0" /> Guest booking site
            </button>
            <button onClick={logout} className="ad-side-item !text-[#ff5c93] hover:!bg-[rgba(240,36,117,0.1)]">
              <LogOut className="h-4 w-4 shrink-0" /> Logout
            </button>
          </div>
        </aside>

        {/* -------- main panel — light reference interior -------- */}
        <div className="flex-1 min-w-0 flex">
          <div className="ad-main flex-1 flex flex-col">
            {/* top bar — inside the light panel */}
            <header className="ad-main-topbar sticky top-0 z-30 print-hide">
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 lg:hidden">
                  <img src="/logo-badge.png" alt="KickOff Arena logo" className="w-8 h-8 shrink-0" />
                  <div className="min-w-0">
                    <div className="fc-display text-[13px] text-white leading-tight truncate">KickOff Arena</div>
                    <div className="text-[11px] font-bold text-[#A3A4A0]">Control room</div>
                  </div>
                </div>
                <div className="hidden lg:flex items-center gap-2.5 min-w-0">
                  <span className="ad-kpi-icon !w-8 !h-8 !rounded-[4px]"><activeTab.icon className="h-4 w-4" /></span>
                  <span className="fc-display text-sm text-white">{activeTab.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline-flex ad-chip ad-chip-lime"><ShieldCheck className="h-3 w-3" /> session · 12h</span>
                  <button onClick={logout} aria-label="Logout" className="lg:hidden w-9 h-9 rounded-[4px] border border-[#2E2E2E] grid place-items-center text-[#ff5c93] hover:bg-[rgba(240,36,117,0.1)] transition-colors">
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </header>

            <main className="flex-1 px-3 sm:px-4 pt-4 pb-28 lg:pb-6 print-hide">
              {tab === "dashboard" && <DashboardPanel refreshTick={refreshTick} />}
              {tab === "schedule" && <SchedulePanel refreshTick={refreshTick} />}
              {tab === "pricing" && <PricingPanel refreshTick={refreshTick} />}
              {tab === "canteen" && <CanteenPanel refreshTick={refreshTick} />}
              {tab === "calculator" && <CalculatorPanel refreshTick={refreshTick} />}
              {tab === "expenses" && <ExpensesPanel refreshTick={refreshTick} onAdd={() => setExpenseOpen(true)} />}
              {tab === "export" && <ExportPanel />}
            </main>

            <footer className="hidden lg:block mt-auto py-3.5 text-center text-[11px] font-semibold text-[#A3A4A0] print-hide">
              {turfName} · dynamic pricing · food corner P&amp;L · VAT 15% (BD)
            </footer>
          </div>
        </div>
      </div>

      {/* ============ mobile bottom nav — navy dock pill ============ */}
      <nav className="ad-mnav lg:hidden" aria-label="Admin sections">
        {TABS.map((t) => (
          <button key={t.id} className="ad-mnav-item" data-active={tab === t.id} onClick={() => setTab(t.id)}>
            <t.icon className="h-4 w-4" /> {t.short}
          </button>
        ))}
      </nav>

      {/* Quick-action FAB: walk-in, expense or canteen sale in three taps */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 print-hide">
        {fabOpen && (
          <div className="ad-fab-menu">
            <button
              onClick={() => { setTab("schedule"); setFabOpen(false); toast.info("Tap any open slot to log the walk-in"); }}
            >
              <UserPlus className="h-4 w-4 text-[#E7E7E3]" /> Log walk-in booking
            </button>
            <button onClick={() => { setTab("canteen"); setFabOpen(false); }}>
              <UtensilsCrossed className="h-4 w-4 text-[#07F468]" /> New food corner sale
            </button>
            <button onClick={() => { setExpenseOpen(true); setFabOpen(false); }}>
              <Plus className="h-4 w-4 text-[#e5484d]" /> Add expense / receipt
            </button>
            <button onClick={() => setFabOpen(false)} className="!text-[#A3A4A0] hover:!text-[#5c5c5a]">
              <X className="h-3.5 w-3.5" /> Close
            </button>
          </div>
        )}
        <button onClick={() => setFabOpen((o) => !o)} aria-label="Quick actions" className="ad-fab">
          {fabOpen ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
        </button>
      </div>

      <AddExpenseDialog
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        onSaved={() => { bumpRefresh(); }}
      />
    </div>
  );
}
