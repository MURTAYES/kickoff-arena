"use client";

// THE CAGE — split lime header band + 60fps scroll-scrubbing legend film
// + closing "Your chapter" callout.

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import GsapVideoScrubber from "../test/GsapVideoScrubber";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const VIEW = { once: true, margin: "-90px" } as const;

export default function CageStories({ onBook }: { onBook: () => void }) {
  return (
    <section id="story" aria-labelledby="story-heading" className="relative pt-16 sm:pt-20">
      {/* ── split header band — the FC Feedback lime panel + wordmark tile ── */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 34 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEW}
          transition={{ duration: 0.8, ease: EASE }}
          className="grid gap-3.5 lg:grid-cols-[1.35fr_1fr]"
        >
          {/* lime gradient panel — black display type on green, like the reference */}
          <div className="relative overflow-hidden rounded-[4px] bg-[linear-gradient(115deg,#0ab751_0%,#07f468_38%,#07f468_64%,#0cd960_100%)] p-6 sm:p-9">
            <div aria-hidden className="fc-facet -left-10 top-0 h-full w-2/3 bg-white/10" />
            <div aria-hidden className="fc-facet -right-16 bottom-0 h-full w-1/2 bg-black/10" />

            <p className="fc-eyebrow fc-eyebrow-dark">The cage — stories from the concrete</p>
            <h2
              id="story-heading"
              className="fc-display mt-4 max-w-xl text-3xl text-[#0C0C0C] sm:text-4xl lg:text-[2.9rem] lg:leading-[1.08]"
            >
              Legends aren&apos;t born in stadiums.
            </h2>
            <p className="mt-4 max-w-lg text-[14.5px] leading-[1.6] text-[#0C0C0C]/80">
              They&apos;re born here — chain-link fences, night air, floodlights buzzing.
              One ball, five friends and something to prove. Every flick, every no-look,
              every last-minute winner was invented on pitches like this one.
            </p>
          </div>

          {/* wordmark tile — giant » + black display on solid lime */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={VIEW}
            transition={{ type: "spring", stiffness: 150, damping: 20, delay: 0.15 }}
            className="relative flex min-h-[190px] flex-col justify-between overflow-hidden rounded-[4px] bg-[#07F468] p-6 sm:p-7"
          >
            <span
              aria-hidden
              className="fc-display pointer-events-none absolute -bottom-7 -right-3 select-none text-[120px] leading-none text-black/10"
            >
              »
            </span>
            <p className="fc-head text-[11px] text-black/70">Five stories · one turf</p>
            <p className="fc-display text-[2.6rem] leading-none text-[#0C0C0C] sm:text-[3.2rem]">
              <span className="text-white">»</span>The Cage
            </p>
          </motion.div>
        </motion.div>
      </div>

      {/* ── full-bleed scroll-scrubbing cage chapters (replaces static legend tiles) ── */}
      <div className="mt-14 sm:mt-20">
        <GsapVideoScrubber embedded />
      </div>

      {/* ── closing row — typographic tile + your chapter ── */}
      <div className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={VIEW}
            transition={{ type: "spring", stiffness: 150, damping: 20 }}
            className="relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-[4px] border border-white/10 bg-[#0C0C0C] p-6 sm:p-8 lg:col-span-7"
          >
            <span aria-hidden className="fc-display pointer-events-none absolute right-4 top-2 select-none text-[64px] leading-none text-[#07F468]">
              »
            </span>
            <span aria-hidden className="fc-display pointer-events-none absolute bottom-1 left-4 select-none rotate-180 text-[64px] leading-none text-[#07F468]">
              »
            </span>
            <p className="fc-head text-[11px] text-white/60">Full time whispers</p>
            <p className="fc-display max-w-sm text-[2rem] leading-[1.12] text-white sm:text-[2.5rem]">
              Your five are <span className="text-[#07F468]">already texting.</span>
            </p>
            <p className="fc-head self-end text-right text-[10.5px] text-white/45">
              The cage opens 6 AM — 11 PM · all weather
            </p>
          </motion.div>

          <motion.div
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
            }}
            initial="hidden"
            whileInView="show"
            viewport={VIEW}
            className="lg:col-span-5 lg:pl-2"
          >
            <motion.p
              variants={{
                hidden: { opacity: 0, y: 14 },
                show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
              }}
              className="fc-head flex items-center gap-2.5 text-[11.5px] text-white/90"
            >
              <motion.span
                aria-hidden
                variants={{
                  hidden: { scaleX: 0 },
                  show: { scaleX: 1, transition: { duration: 0.5, ease: EASE, delay: 0.1 } },
                }}
                className="h-[3px] w-4 origin-left shrink-0 bg-[#07F468]"
              />
              Your chapter
            </motion.p>
            <motion.p
              variants={{
                hidden: { opacity: 0, y: 16 },
                show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
              }}
              className="mt-3.5 max-w-md text-[14.5px] leading-[1.6] text-[#AFAFAF]"
            >
              The next chapter of this story doesn&apos;t need a scout, an academy or a
              stadium. It needs a slot, your five and seventy minutes of noise. Book the
              turf — the rest is up to you.
            </motion.p>
            <motion.div
              variants={{
                hidden: { opacity: 0, scale: 0.88, y: 12 },
                show: {
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  transition: { type: "spring", stiffness: 260, damping: 19, delay: 0.15 },
                },
              }}
              className="mt-6"
            >
              <button onClick={onBook} className="btn-fc btn-fc-solid h-11 px-6 text-[14px]">
                Claim the cage <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
