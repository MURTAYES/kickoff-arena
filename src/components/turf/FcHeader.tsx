"use client";

// FcHeader — THE one masthead for KickOff Arena (user direction: a single
// header design shared by the landing page and the booking page).
// EA-masthead anatomy: fixed solid-navy bar (#171A29), KO badge + expanded
// wordmark on the left, optional condensed-caps nav, actions slot on the
// right. A hairline bottom border fades in after 24px of scroll on every
// page that mounts it, so the two pages behave identically.
//
// Mobile constraint (measured, do NOT regress): at 390px the row is
// badge 36 + gap 10 + wordmark ≈118 + gap 10 + [lock 36 + gap 10 + CTA ≈118]
// + px-3 ×2 = 378 ≤ 390. Keep gap-2.5 px-3 / sm:gap-6 sm:px-6, the 14/17px
// wordmark step and the 12.5/13px CTA step exactly as they are.

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export type FcNavLink = { label: string; href: string };

export default function FcHeader({
  navLinks = [],
  actions,
  onBrand,
}: {
  navLinks?: FcNavLink[];
  actions: React.ReactNode;
  /** when given, the brand row is a button (book page → back home);
      otherwise it anchors to #top (landing) */
  onBrand?: () => void;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const brand = (
    <>
      <img
        src="/logo-badge.png"
        alt="KickOff Arena logo"
        className="h-9 w-9 shrink-0"
        width={36}
        height={36}
      />
      <span className="fc-display text-[14px] leading-none text-white sm:text-[17px]">
        KickOff <span className="text-[#07F468]">Arena</span>
      </span>
    </>
  );

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 bg-[#171A29] print-hide ${
        scrolled ? "border-b border-white/10" : "border-b border-transparent"
      }`}
    >
      <motion.nav
        aria-label="Main navigation"
        initial={{ y: -64, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 22, delay: 0.15 }}
        className="mx-auto flex h-14 max-w-[1400px] items-center gap-2.5 px-3 sm:gap-6 sm:px-6"
      >
        {onBrand ? (
          <button
            onClick={onBrand}
            aria-label="Back to home"
            className="flex min-w-0 shrink-0 items-center gap-2.5"
          >
            {brand}
          </button>
        ) : (
          <a href="#top" className="flex shrink-0 items-center gap-2.5">
            {brand}
          </a>
        )}

        {navLinks.length > 0 && (
          <div className="hidden items-center gap-7 md:flex">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="nav-link fc-head text-[13px] text-white/85">
                {l.label}
              </a>
            ))}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2.5">{actions}</div>
      </motion.nav>
    </header>
  );
}
