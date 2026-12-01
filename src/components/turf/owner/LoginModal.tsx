"use client";

// ============================================================================
// LOGIN MODAL — the admin sign-in POPUP.
//
// User direction: "login page will be pop up page. when anyone click login
// button a pop up page will occur." The full-page login screen is gone:
// every admin entry point (header lock on the landing, lock chips on the
// book page, footer links, direct /owner visits) now springs THIS dialog
// over whatever the user is looking at. A successful sign-in stores the
// token and calls onAuthenticated — the shell (HomeClient / OwnerView)
// swaps to the control room, whose session probe validates the fresh token.
//
// Self-contained on purpose: owns its fields, the /api/owner/login call,
// the demo autofill, toasts, focus, ESC/backdrop/X close and body scroll
// lock — shells mount it with three props and nothing else. The form reuses
// the .ad-login card language from owner.css, animated with the same spring
// pattern as the Reserve & Pay dialog. Portaled to document.body so no
// transformed ancestor (view-swap, hero parallax) can re-anchor the overlay.
// ============================================================================

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Lock, X } from "lucide-react";
import { toast } from "sonner";
import { setToken } from "@/lib/owner-client";
import "./owner.css";

const SHOW_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const DEMO_EMAIL = SHOW_DEMO ? "admin@kickoff.com.bd" : "";
const DEMO_PASS = SHOW_DEMO ? "kickoff123" : "";

export default function LoginModal({
  open,
  onClose,
  onAuthenticated,
  turfName = "Admin Portal",
}: {
  open: boolean;
  /** backdrop / X / ESC — never fires mid-submit */
  onClose: () => void;
  /** fired once after the token is stored — the shell swaps to the dashboard */
  onAuthenticated: () => void;
  turfName?: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Latest-callback refs: the shells pass inline arrows, so the close/auth
  // handlers must be read at event time, not subscription time.
  const busyRef = useRef(false);
  busyRef.current = busy;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onAuthRef = useRef(onAuthenticated);
  onAuthRef.current = onAuthenticated;

  const requestClose = () => {
    // An in-flight login must never be dismissed into an unknown state.
    if (!busyRef.current) onCloseRef.current();
  };

  // Focus the email field once the spring settles, trap ESC and lock page
  // scroll for the lifetime of the popup.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => emailRef.current?.focus(), 260);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const login = async () => {
    if (busyRef.current) return;
    if (!email.trim() || !password) {
      toast.error("Enter email and password");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Login failed");
        return;
      }
      if (d.token) setToken(d.token); // iframe-proof credential (cookies can be blocked)
      toast.success("Welcome back, admin!");
      setEmail("");
      setPassword("");
      onAuthRef.current();
    } catch {
      // network failure — back to the form instead of a stuck spinner
      toast.error("Network error — try again");
    } finally {
      setBusy(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="login-pop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-[4px] sm:items-center sm:p-4 print-hide"
          role="dialog"
          aria-modal="true"
          aria-label="Owner sign in"
          onClick={requestClose}
        >
          <motion.div
            initial={{ y: 56, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="ad-login ad-login-pop relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={requestClose}
              aria-label="Close sign in"
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-[4px] border border-white/10 text-[#C2C2BE] transition hover:border-[#07F468]/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {/* brand row — lime badge + poster caps, mirrors the sidebar */}
            <div className="ad-login-brand pr-10">
              <img
                src="/logo-badge.png"
                alt="KickOff Arena logo"
                className="w-11 h-11 shrink-0 drop-shadow-[0_10px_22px_rgba(7,244,104,0.25)]"
              />
              <div className="min-w-0">
                <h1 className="fc-display text-[17px] text-white leading-tight">KickOff Arena</h1>
                <p className="text-[12px] font-bold text-[#C2C2BE] mt-0.5 truncate">Control room — {turfName}</p>
              </div>
            </div>

            <div className="ad-login-form">
              <h2 className="fc-display text-xl text-white">Owner sign in</h2>
              <p className="text-[13px] font-semibold text-[#C2C2BE] mt-1">
                Guests never need an account — this desk runs the venue.
              </p>
              <div className="mt-4 space-y-3">
                <div>
                  <Label htmlFor="o-email" className="ad-label">Email</Label>
                  <Input
                    id="o-email"
                    ref={emailRef}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@kickoff.com.bd"
                    autoComplete="email"
                    className="ad-field mt-1"
                    onKeyDown={(e) => e.key === "Enter" && login()}
                  />
                </div>
                <div>
                  <Label htmlFor="o-pass" className="ad-label">Password</Label>
                  <Input
                    id="o-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="ad-field mt-1"
                    onKeyDown={(e) => e.key === "Enter" && login()}
                  />
                </div>
                <button onClick={login} disabled={busy} className="ad-btn ad-btn-lime w-full h-11 text-[13px]">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Sign in to the control room
                </button>
                {SHOW_DEMO && (
                  <div className="text-[12px] font-semibold text-[#C2C2BE] border border-[#2E2E2E] bg-[#131313] rounded-[4px] p-2.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 text-[11.5px] leading-snug">
                      Demo — <span className="font-mono font-bold text-white">{DEMO_EMAIL}</span> / <span className="font-mono font-bold text-white">{DEMO_PASS}</span>
                    </span>
                    <button
                      onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASS); }}
                      className="shrink-0 rounded-[4px] bg-[#07F468] text-[#0C0C0C] text-[11px] font-extrabold uppercase tracking-wide px-3 py-1.5 cursor-pointer hover:bg-[#0ab751] transition-colors"
                      title="Fill the demo credentials for me"
                    >
                      Autofill
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
