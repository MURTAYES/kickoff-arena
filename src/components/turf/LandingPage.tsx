"use client";

// FC27 AUTHENTIC landing page (design.md) — rebuilt against the live
// EA SPORTS FC 27 site reference: flat near-black canvas (#151616),
// signature green #07F468, Cruyff Sans Expanded/Condensed type voices,
// 4px radii, hairline bands, faceted green geometry.
// FUNCTION PARITY: every section, anchor, handler and data block from
// the previous landing is preserved 1:1 — only structure/styling changed.
// The 3D match scene (HeroScene → TurfScene) is untouched.

import { Fragment, useEffect, useRef, useState } from "react";
import {
  motion,
  MotionConfig,
  useInView,
  useTransform,
} from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  MapPin, Clock, Zap, ShieldCheck,
  ChevronDown, ArrowRight, Coins, Lock, Timer, CalendarDays,
} from "lucide-react";
import { useScroll, useSpring as useFmSpring } from "framer-motion";
import "./landing/landing.css";
import CageStories from "./landing/CageStories";
import HeroScene from "./landing/HeroScene";
import FcHeader from "./FcHeader";
import LoginModal from "./owner/LoginModal";

/* ---------------- shared pieces ---------------- */

const reveal = {
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-70px" },
  transition: { duration: 0.6, ease: "easeOut" as const },
};

function StatCounter({
  value,
  suffix,
  label,
}: {
  value: number;
  suffix: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const dur = 1400;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  return (
    <div ref={ref} className="text-center">
      <p className="fc-display text-3xl text-[#07F468] sm:text-4xl">
        {n.toLocaleString("en-US")}
        <span>{suffix}</span>
      </p>
      <p className="fc-head mt-1.5 text-[11px] text-[#8C8D8A]">
        {label}
      </p>
    </div>
  );
}

/* FC27 section heading — centered expanded mega caps + EA-Text subline
   (the site's "FEATURES" / "STEP INTO THE GROUNDS" pattern) */
function SectionHeading({
  kicker,
  title,
  sub,
  align = "center",
}: {
  kicker: string;
  title: string;
  sub?: string;
  align?: "center" | "left";
}) {
  return (
    <motion.div
      {...reveal}
      className={`max-w-2xl ${align === "center" ? "mx-auto text-center" : ""}`}
    >
      <p className={`fc-eyebrow ${align === "center" ? "justify-center" : ""}`}>
        {kicker}
      </p>
      <h2 className="fc-display mt-4 text-3xl text-white sm:text-4xl lg:text-[2.75rem]">
        {title}
      </h2>
      {sub && (
        <p className="mt-4 text-[15px] leading-[1.45] text-[#AFAFAF]">
          {sub}
        </p>
      )}
    </motion.div>
  );
}

/* ---------------- content data (unchanged) ---------------- */

const STEPS = [
  {
    n: "01",
    icon: CalendarDays,
    img: "/how-pick.webp",
    alt: "Hand holding a phone with the KickOff Arena slot picker over a floodlit turf",
    title: "Pick your slot",
    chip: "~ 10 seconds",
    body: "Scroll the date strip, choose 60 or 90 minutes, and watch live prices for every slot of the day — discounts and surge badges included.",
  },
  {
    n: "02",
    icon: Timer,
    img: "/how-hold.webp",
    alt: "Referee stopwatch and a ball on the turf — the 7-minute hold",
    title: "Hold it for 7 minutes",
    chip: "7-min hold",
    body: "Tap Book Now and your slots are instantly reserved. A countdown shows exactly how long they stay yours while you check out.",
  },
  {
    n: "03",
    icon: Coins,
    img: "/how-pay.webp",
    alt: "Phone showing the entry pass QR code at the venue gate",
    title: "Pay & play",
    chip: "Instant pass",
    body: "bKash, Nagad or card — in full or 30% advance. Your entry pass appears on screen with a booking reference. Show it at the gate.",
  },
];

const FAQS = [
  {
    q: "Do I need an account to book?",
    a: "No. KickOff Arena is zero-login — enter your name, phone and email at checkout and you're done. Your booking reference is your entry pass.",
  },
  {
    q: "How does the 30% advance option work?",
    a: "When you reach checkout you can either pay in full or pay just 30% now. The remaining balance is collected at the venue before your game. Both options lock the slot equally.",
  },
  {
    q: "What happens if my 7-minute hold expires?",
    a: "The slots are released automatically back into the pool and you can simply pick again. Holds exist so two groups can never pay for the same slot — the countdown keeps checkout honest.",
  },
  {
    q: "How are prices actually calculated?",
    a: "Each slot starts from a base rate (৳1,200 weekdays, ৳1,500 Fri–Sun) and is adjusted live by six factors — time of day, current demand, how far ahead you book, the rain forecast, the temperature and the season — always inside a ৳700 – ৳3,000 band.",
  },
  {
    q: "What if it rains on my booking?",
    a: "The turf is all-weather and games run rain or shine — that's why rainy-forecast slots are automatically discounted. If heavy rain is predicted, those evenings become the cheapest time to play.",
  },
];

const MARQUEE = [
  "Floodlit 5-a-side turf",
  "Book in 60 seconds",
  "All-weather turf",
  "30% advance option",
  "Walk-ins welcome",
  "Open 6 AM – 11 PM",
  "Instant confirmation",
  "Pay at the venue",
];

/* ---------------- page ---------------- */

export default function LandingPage({
  onBook,
  onOwner,
}: {
  onBook: () => void;
  onOwner: () => void;
}) {
  const { scrollYProgress } = useScroll();
  const progress = useFmSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });

  // Admin entry — the login page is a POPUP (user direction): every admin
  // button here springs the sign-in dialog; only a successful sign-in
  // navigates to the control room.
  const [loginOpen, setLoginOpen] = useState(false);
  const openLogin = () => setLoginOpen(true);
  const loginSuccess = () => {
    setLoginOpen(false);
    onOwner();
  };

  // hero parallax — copy drifts up gently, the match frame glides faster
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: heroProg } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroYCopy = useTransform(heroProg, [0, 1], [0, -64]);
  const heroYScene = useTransform(heroProg, [0, 1], [0, -118]);
  const heroFade = useTransform(heroProg, [0, 0.8], [1, 0]);

  // demo band parallax — the phone glides gently inside the grey band
  const howRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: howProg } = useScroll({
    target: howRef,
    offset: ["start end", "end start"],
  });
  const howDemoY = useTransform(howProg, [0, 1], [44, -44]);
  const howDemoYs = useFmSpring(howDemoY, { stiffness: 110, damping: 26, mass: 0.5 });
  const howGatesY = useTransform(howProg, [0, 1], [20, -30]);
  const howGatesYs = useFmSpring(howGatesY, { stiffness: 110, damping: 26, mass: 0.5 });

  return (
    <MotionConfig reducedMotion="never">
      {/* scroll progress — flat signature-green hairline bar (FC27 accent) */}
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-[#07F468]"
        style={{ scaleX: progress }}
      />
      <div className="fc27-page min-h-screen flex flex-col antialiased">
        {/* ============ FULL-PAGE BLURRED BACKDROP — one night-turf photo
             fixed behind everything; text + cards float on translucent
             panels above it (FC27 reference pattern). Static <img>, blur
             baked into the asset — no runtime filter cost. ============ */}
        <div className="fc-bg" aria-hidden="true">
          <img
            src="/landing-bg.jpg"
            alt=""
            width={1600}
            height={914}
            decoding="async"
          />
          <div className="fc-bg-scrim" />
        </div>

        {/* ============ HEADER — one masthead for the whole arena,
            shared with the book page (FcHeader) ============ */}
        <FcHeader
          navLinks={[
            { label: "The cage", href: "#story" },
            { label: "How it works", href: "#how" },
            { label: "FAQ", href: "#faq" },
          ]}
          actions={
            <>
              {/* owner entry — ghost square next to the CTA; opens the
                  sign-in POPUP instead of navigating */}
              <button
                onClick={openLogin}
                aria-label="Admin portal — owner login and dashboard"
                title="Admin portal"
                className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/25 text-white/75 transition hover:border-[#07F468]/70 hover:text-[#07F468]"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                onClick={onBook}
                className="btn-fc btn-fc-solid h-9 whitespace-nowrap px-3.5 text-[12.5px] sm:px-5 sm:text-[13px]"
              >
                Book a slot
              </button>
            </>
          }
        />

        {/* ============ HERO — flat dark canvas, green facets, match right ============ */}
        <section id="top" ref={heroRef} className="relative flex min-h-[100svh] flex-col overflow-hidden">
          <div className="hero-glow absolute inset-0" aria-hidden="true" />
          {/* FC27 faceted green ribbons — flat solid slices, never gradients */}
          <div className="fc-facet left-[-8%] top-[6%] h-[30vh] w-[26vw] bg-[#07F468] opacity-[0.14]" aria-hidden="true" />
          <div className="fc-facet left-[36%] top-[-8%] h-[22vh] w-[20vw] bg-[#1CF575] opacity-[0.10]" aria-hidden="true" />
          <div className="fc-facet right-[-5%] bottom-[18%] h-[20vh] w-[16vw] bg-[#97FCC1] opacity-[0.08]" aria-hidden="true" />

          <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 px-4 pb-20 pt-28 sm:px-6 lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)] lg:gap-10 lg:pt-32">
            {/* ---- copy column — parallax on scroll ---- */}
            <motion.div style={{ y: heroYCopy, opacity: heroFade }} className="flex flex-col items-start text-left">
              <motion.p
                initial={{ opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.05 }}
                className="fc-eyebrow"
              >
                Floodlit 5-a-side · Uttara, Dhaka
              </motion.p>
              {/* headline — word-by-word spring entrance, Cruyff expanded caps */}
              <h1 className="fc-display mt-5 text-[13vw] text-white sm:text-5xl lg:text-[4rem]">
                {[
                  ["Your", "game."],
                  ["Your", "glory."],
                ].map(([w1, w2], line) => (
                  <Fragment key={`line-${line}`}>
                    {line > 0 && <br />}
                    {[w1, w2].map((w, i) => (
                      <Fragment key={`${w}-${i}`}>
                        {i > 0 && " "}
                        <motion.span
                          initial={{ opacity: 0, y: 42, rotate: 3 }}
                          animate={{ opacity: 1, y: 0, rotate: 0 }}
                          transition={{ type: "spring", stiffness: 210, damping: 20, delay: 0.12 + (line * 2 + i) * 0.09 }}
                          className="inline-block will-change-transform"
                        >
                          {line === 1 && i === 1 ? (
                            <span className="text-[#07F468]">{w}</span>
                          ) : (
                            <span className="text-white">{w}</span>
                          )}
                        </motion.span>
                      </Fragment>
                    ))}
                  </Fragment>
                ))}
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.55, ease: "easeOut" }}
                className="mt-6 max-w-lg text-pretty text-base leading-[1.45] text-[#AFAFAF]"
              >
                One ball, five friends, ninety minutes under the lights —
                the way the game was always meant to be played. Book your
                slot in 60 seconds, hold it free for 7, pay by bKash.
              </motion.p>

              {/* CTA row — flat green solid + outline (FC27 buttons) */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.66, ease: "easeOut" }}
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <motion.button
                  onClick={onBook}
                  whileTap={{ scale: 0.98 }}
                  className="btn-fc btn-fc-solid h-[52px] px-8 text-base"
                >
                  <Zap className="h-5 w-5" /> Book a slot
                </motion.button>
                <a
                  href="#how"
                  className="btn-fc btn-fc-outline h-[52px] px-7 text-base"
                >
                  How it works <ArrowRight className="h-4 w-4" />
                </a>
              </motion.div>
            </motion.div>

            {/* ---- match column: the 3D night match, floating + parallax ---- */}
            <motion.div style={{ y: heroYScene, opacity: heroFade }} className="relative min-w-0">
              <motion.div
                initial={{ opacity: 0, y: 34, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 120, damping: 19, delay: 0.25 }}
                className="relative"
              >
                {/* frameless seamless window: the transparent-canvas turf
                    island sits grounded on the dark hero canvas */}
                <div className="relative h-[340px] sm:h-[420px] lg:h-[540px]">
                  <HeroScene />
                </div>
              </motion.div>
            </motion.div>
          </div>

          {/* scroll hint */}
          <a
            href="#how"
            aria-label="Scroll to how it works"
            className="bob absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-white/40 transition-colors hover:text-[#07F468]"
          >
            <ChevronDown className="h-7 w-7" />
          </a>
        </section>

        {/* ============ MARQUEE — flat black strip, condensed caps, green diamonds ============ */}
        <div className="relative overflow-hidden border-y border-white/10 bg-[#0C0C0C]/80 py-3.5" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center">
                {MARQUEE.map((item) => (
                  <span
                    key={`${copy}-${item}`}
                    className="fc-head flex items-center gap-6 pr-6 text-[13px] text-white/85"
                  >
                    {item} <span className="text-[#07F468]">◆</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ============ STATS — flat band, expanded green numerals ============ */}
        <section className="relative px-4 pt-12 sm:px-6" aria-label="Arena in numbers">
          <motion.div
            {...reveal}
            className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-white/10 bg-white/10 sm:grid-cols-4"
          >
            {[
              { value: 2400, suffix: "+", label: "Matches played" },
              { value: 60, suffix: "s", label: "Average booking" },
              { value: 7, suffix: "min", label: "Free slot hold" },
              { value: 4, suffix: "", label: "Payment rails" },
            ].map((s) => (
              <div key={s.label} className="bg-[#0C0C0C]/80 px-4 py-9">
                <StatCounter value={s.value} suffix={s.suffix} label={s.label} />
              </div>
            ))}
          </motion.div>
        </section>

        {/* ============ THE CAGE — story band rebuilt on the FC Feedback
            reference: lime split header, scroll-scrubbing cage chapters ============ */}
        <CageStories onBook={onBook} />

        {/* ============ HOW IT WORKS — centered mega heading + feature tiles ============ */}
        <section id="how" ref={howRef} aria-labelledby="how-heading" className="relative px-4 pb-8 pt-20 sm:px-6 sm:pt-24">
          <div className="relative mx-auto max-w-6xl" id="how-heading">
            <SectionHeading
              kicker="How it works"
              title="Three gates, then the pitch."
              sub="Walk the tunnel — pick, hold, pay. No accounts anywhere in the flow, about 60 seconds end to end."
            />
          </div>

          <div className="relative mx-auto mt-14 max-w-6xl">
            <motion.div style={{ y: howGatesYs }}>
              <div className="grid gap-5 md:grid-cols-3">
                {STEPS.map(({ n, icon: Icon, img, alt, title, body, chip }, i) => (
                  <motion.div
                    key={n}
                    initial={{ opacity: 0, y: 46 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-70px" }}
                    transition={{ type: "spring", stiffness: 170, damping: 20, delay: 0.15 + i * 0.17 }}
                    className="group overflow-hidden rounded-[4px] border border-white/10 bg-[#0C0C0C]/85 transition-colors duration-300 hover:border-white/25"
                  >
                    {/* step photo — webp, 4:3 crop */}
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img
                        src={img}
                        alt={alt}
                        width={880}
                        height={660}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.045]"
                      />
                      <span className="fc-display absolute left-4 top-4 inline-flex items-center rounded-[4px] bg-[#07F468] px-2.5 py-1.5 text-[13px] leading-none text-[#0C0C0C]">
                        {n}
                      </span>
                    </div>
                    <div className="p-5 sm:p-6">
                      <h3 className="fc-head flex items-center gap-2.5 text-[17px] leading-tight text-white">
                        <Icon className="h-[18px] w-[18px] shrink-0 text-[#07F468]" aria-hidden="true" />
                        {title}
                      </h3>
                      <p className="mt-3 text-[13.5px] leading-[1.5] text-[#AFAFAF]">{body}</p>
                      <span className="fc-head mt-4 inline-flex items-center gap-1.5 rounded-[4px] border border-white/15 px-3 py-1.5 text-[11px] text-[#07F468]">
                        <Timer className="h-3.5 w-3.5" aria-hidden="true" /> {chip}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* ============ LIVE DEMO — full-bleed #3F403F band (FC27 band pattern) ============ */}
        <section aria-labelledby="demo-heading" className="relative mt-12 bg-[#3F403F]/85 px-4 py-16 sm:px-6 sm:py-20">
          <motion.div
            style={{ y: howDemoYs }}
            initial={{ opacity: 0, y: 56 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-90px" }}
            transition={{ type: "spring", stiffness: 150, damping: 20 }}
            className="relative mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-[auto_minmax(0,1fr)] md:gap-14"
          >
            {/* phone with the looping flow GIF */}
            <div className="relative mx-auto w-[280px] max-w-full sm:w-[320px]">
              <motion.img
                src="/how-it-works.gif"
                alt="Animated demo of the booking flow: pick a slot, hold it for 7 minutes, pay by bKash, and play under floodlights"
                width={440}
                height={540}
                loading="lazy"
                decoding="async"
                className="relative w-full rounded-[4px]"
                whileHover={{ scale: 1.015 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
              />
            </div>
            {/* copy */}
            <div id="demo-heading" className="text-center md:text-left">
              <h3 className="fc-display text-3xl leading-tight text-white sm:text-4xl">
                Sixty seconds.
                <br />
                Zero sign-ups.
              </h3>
              <p className="mt-4 text-[15px] leading-[1.45] text-[#E7E7E3]/85">
                The whole journey on one screen — this is exactly what your thumb will do on booking night.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 md:justify-start">
                {[
                  ["01", "Pick"],
                  ["02", "Hold"],
                  ["03", "Pay"],
                  ["04", "Play"],
                ].map(([n, label], i) => (
                  <motion.span
                    key={n}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-90px" }}
                    transition={{ delay: 0.25 + i * 0.09, duration: 0.35 }}
                    className="fc-head inline-flex items-center gap-2 rounded-[4px] border border-white/20 bg-white/5 px-3.5 py-2 text-[12px] text-white"
                  >
                    <span className="text-[#07F468]">{n}</span> {label}
                  </motion.span>
                ))}
              </div>
              <div className="mt-7">
                <button onClick={onBook} className="btn-fc btn-fc-solid h-12 px-7 text-[15px]">
                  Book a slot <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ============ FAQ — flat dark band ============ */}
        <section id="faq" aria-labelledby="faq-heading" className="relative px-4 pb-16 pt-16 sm:px-6 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-3xl px-1">
            <div id="faq-heading" className="text-center [&>div]:mx-auto [&>div]:text-center">
              <SectionHeading
                kicker="Questions"
                title="Before you lace up."
              />
            </div>
            <motion.div {...reveal} className="mt-10 rounded-[4px] border border-white/10 bg-[#0C0C0C]/85 p-4 sm:p-6">
              <Accordion type="single" collapsible className="w-full">
                {FAQS.map((f, i) => (
                  <AccordionItem key={f.q} value={`faq-${i}`} className="border-white/10">
                    <AccordionTrigger className="fc-head gap-3 py-5 text-left text-[15px] text-white hover:text-[#07F468] hover:no-underline">
                      {f.q}
                    </AccordionTrigger>
                    <AccordionContent className="pb-5 text-sm leading-[1.5] text-[#AFAFAF]">
                      {f.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </motion.div>
          </div>
        </section>

        {/* ============ CLOSING CTA — full-bleed green faceted band (FC27 hero pattern) ============ */}
        <section aria-labelledby="cta-heading" className="relative overflow-hidden bg-[#07F468] px-4 py-20 text-center sm:px-6 sm:py-24">
          {/* faceted dark slices — the FC27 geometric signature, dark-on-green */}
          <div aria-hidden="true" className="fc-facet -left-10 -top-14 h-[130%] w-[34%] rotate-[8deg] bg-[#0C0C0C]/[0.08]" />
          <div aria-hidden="true" className="fc-facet -right-8 top-0 h-full w-[24%] -rotate-[10deg] bg-[#0C0C0C]/[0.10]" />
          <div aria-hidden="true" className="fc-facet left-[32%] -bottom-10 h-[55%] w-[28%] rotate-[4deg] bg-[#97FCC1]/[0.35]" />

          <motion.div {...reveal} className="relative mx-auto max-w-3xl">
            <p className="fc-eyebrow fc-eyebrow-dark justify-center">Floodlights on</p>
            <h2 id="cta-heading" className="fc-display mt-4 text-balance text-4xl leading-[1.05] text-[#0C0C0C] sm:text-6xl">
              Your slot isn&apos;t
              <br />
              taken yet.
            </h2>
            <p className="relative mx-auto mt-5 max-w-xl text-[15px] leading-[1.45] text-[#0C0C0C]/75">
              Seven minutes is all a hold lasts. Grab yours, pay by bKash, and bring your A-game to Uttara, Dhaka.
            </p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <motion.button
                onClick={onBook}
                whileTap={{ scale: 0.98 }}
                className="btn-fc btn-fc-dark h-[52px] px-8 text-base"
              >
                <Zap className="h-5 w-5 text-[#07F468]" /> Book a slot now
              </motion.button>
              <span className="fc-head text-[12px] text-[#0C0C0C]/70">Open 6 AM – 11 PM, every day</span>
            </div>
          </motion.div>
        </section>

        {/* ============ FOOTER — #2A2B2A, hairline rows (ea.com legal footer) ============ */}
        <footer className="relative mt-auto bg-[#2A2B2A]">
          <div className="mx-auto max-w-6xl px-4 pb-6 pt-12 sm:px-6">
            <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
              <div>
                <div className="flex items-center gap-2.5">
                  <img src="/logo-badge.png" alt="KickOff Arena logo" className="h-9 w-9" />
                  <span className="fc-display text-[17px] text-white">
                    KickOff <span className="text-[#07F468]">Arena</span>
                  </span>
                </div>
                <p className="mt-4 max-w-sm text-sm leading-[1.5] text-[#AFAFAF]">
                  Every legend needs a pitch. Ours is floodlit, all-weather, and yours in 60 seconds.
                </p>
                <div className="mt-4 space-y-1.5 text-sm text-[#AFAFAF]">
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-[#07F468]" aria-hidden="true" /> Rabindra Sarani, Uttara, Dhaka
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0 text-[#07F468]" aria-hidden="true" /> Open 6 AM – 11 PM, every day
                  </p>
                </div>
              </div>
              <nav aria-label="Explore" className="text-sm">
                <h3 className="fc-head text-[12px] text-white/60">EXPLORE</h3>
                <ul className="mt-4 space-y-2.5">
                  {[
                    ["How it works", "#how"],
                    ["FAQ", "#faq"],
                  ].map(([label, href]) => (
                    <li key={href}>
                      <a href={href} className="text-[#AFAFAF] transition-colors hover:text-[#07F468]">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <nav aria-label="Quick actions" className="text-sm">
                <h3 className="fc-head text-[12px] text-white/60">PLAY</h3>
                <ul className="mt-4 space-y-2.5">
                  <li>
                    <button onClick={onBook} className="text-[#AFAFAF] transition-colors hover:text-[#07F468]">
                      Book a slot
                    </button>
                  </li>
                  <li>
                    <button onClick={openLogin} className="flex items-center gap-1.5 text-[#AFAFAF] transition-colors hover:text-[#07F468]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Admin portal
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
            <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 py-5 text-xs text-[#8C8D8A] sm:flex-row">
              <p>© {new Date().getFullYear()} KickOff Arena • Rabindra Sarani, Uttara, Dhaka</p>
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#07F468]" aria-hidden="true" />
                Demo payment gateway • No real money moves
              </p>
            </div>
          </div>
        </footer>
      </div>

      {/* ============ Owner sign-in POPUP — springs over this view; the
          dashboard swap happens only after a successful sign-in ============ */}
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} onAuthenticated={loginSuccess} />
    </MotionConfig>
  );
}
