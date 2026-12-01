"use client";

// THE CAGE — story band rebuilt against the EA FC Feedback page reference:
// lime split header band, zigzag rows of big dark image tiles with mixed
// white/lime display headlines, green-bar caps eyebrows, lime pill chips,
// giant » marks.

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const VIEW = { once: true, margin: "-90px" } as const;

const STORIES = [
  {
    img: "/legends/legend-n10.jpg",
    alt: "A Classic 10 in red and blue bursting past a sliding tackle under cage floodlights",
    name: "Classic 10",
    epithet: "Pure magic",
    creed: "Magic is just ten thousand hours on turf.",
    body: "No coach ever taught him the no-look. The cage did. Ten thousand hours after school with the ball glued to his left boot, chain-link teaching him angles no whiteboard could. By the time the floodlights found him, the pass had already happened.",
  },
  {
    img: "/legends/legend-showman.jpg",
    alt: "A showman hanging mid-air in an overhead kick inside a cage pitch",
    name: "The Showman",
    epithet: "Still recess",
    creed: "Play like it's still recess.",
    body: "Every generation gets one player who treats the scoreline like a suggestion. He sings over the ball, laughs at markers, celebrates before he scores, and somehow the highlight reel follows him home. The cage is his playground. Recess never ended.",
  },
  {
    img: "/legends/legend-captain.jpg",
    alt: "A captain in red and black launching into a slide tackle on the night turf",
    name: "The Captain",
    epithet: "The badge",
    creed: "Defend like the badge is on your chest.",
    body: "He doesn't need the winner. He makes sure someone else can score it. First into every fifty-fifty, last off the turf, voice carrying over the generators. Out here no kit carries a crest. The badge lives on his chest.",
  },
  {
    img: "/legends/legend-aerialist.jpg",
    alt: "An aerialist in purple suspended in a bicycle kick against the night sky",
    name: "The Aerialist",
    epithet: "No gravity",
    creed: "Gravity is a suggestion.",
    body: "Where everyone else sees a cross, he sees an exit ramp. Bicycle kicks weren't invented on manicured grass. They were invented on hard concrete, where falling costs more and glory pays double. Gravity has filed a complaint. He has ignored it.",
  },
  {
    img: "/legends/legend-joker.jpg",
    alt: "A joker in yellow slaloming past a wall of sliding defenders",
    name: "The Joker",
    epithet: "Last laugh",
    creed: "Dribble first. Explain later.",
    body: "Three defenders close in and he is already through, the ball rolled into a gap that looked shut a second earlier. Nobody can explain what happened, including him. Dribble first, explain later. Apologies are issued at full time, never before.",
  },
];

const ch = (i: number) => String(i + 1).padStart(2, "0");

function StoryRow({ story, i }: { story: (typeof STORIES)[number]; i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const tileLeft = i % 2 === 0;

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const imgY = useTransform(scrollYProgress, [0, 1], [18, -18]);

  return (
    <div ref={ref} className="grid items-center gap-5 lg:grid-cols-12 lg:gap-8">
      {/* ── image tile ── */}
      <motion.article
        aria-label={`${story.name} — ${story.epithet}`}
        className={`lg:col-span-7 ${tileLeft ? "lg:order-1" : "lg:order-2"}`}
      >
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={VIEW}
          className="overflow-hidden rounded-[4px]"
        >
          <motion.div
            variants={{
              hidden: tileLeft
                ? { clipPath: "inset(0% 100% 0% 0%)" }
                : { clipPath: "inset(0% 0% 0% 100%)" },
              show: {
                clipPath: "inset(0% 0% 0% 0%)",
                transition: { duration: 0.95, ease: EASE },
              },
            }}
            className="relative aspect-[16/10] overflow-hidden rounded-[4px] border border-white/10 bg-[#0C0C0C]"
          >
            <motion.div style={{ y: imgY }} className="absolute inset-0 scale-[1.08]">
              <img
                src={story.img}
                alt={story.alt}
                width={1200}
                height={750}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </motion.div>

            <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
            <div aria-hidden className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 to-transparent" />

            <motion.div
              aria-hidden
              initial={{ opacity: 0, x: tileLeft ? 24 : -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={VIEW}
              transition={{ duration: 0.7, ease: EASE, delay: 0.55 }}
              className={`fc-facet top-7 h-24 w-44 bg-[#07F468]/25 ${
                tileLeft ? "-right-8" : "-left-8 rotate-180"
              }`}
            />

            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={VIEW}
              className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-6"
            >
              <div className="overflow-hidden">
                <motion.span
                  variants={{
                    hidden: { y: "112%" },
                    show: { y: "0%", transition: { duration: 0.75, ease: EASE, delay: 0.3 } },
                  }}
                  className="fc-display block text-[30px] leading-[1.06] text-white sm:text-[42px]"
                >
                  {story.name}
                </motion.span>
              </div>
              <div className="overflow-hidden">
                <motion.span
                  variants={{
                    hidden: { y: "112%" },
                    show: { y: "0%", transition: { duration: 0.75, ease: EASE, delay: 0.42 } },
                  }}
                  className="fc-display block text-[30px] leading-[1.06] text-[#07F468] sm:text-[42px]"
                >
                  {story.epithet}
                </motion.span>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.article>

      {/* ── text column ── */}
      <motion.div
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: 0.1, delayChildren: 0.22 } },
        }}
        initial="hidden"
        whileInView="show"
        viewport={VIEW}
        className={`relative lg:col-span-5 ${tileLeft ? "lg:order-2 lg:pl-2" : "lg:order-1 lg:pr-2"}`}
      >
        <span
          aria-hidden
          className="fc-display pointer-events-none absolute -top-9 right-0 select-none text-[110px] leading-none text-white/[0.05]"
        >
          {ch(i)}
        </span>

        <motion.h3
          variants={{
            hidden: { opacity: 0, y: 16 },
            show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
          }}
          className="fc-display mt-2 text-2xl text-white sm:text-[1.7rem]"
        >
          {story.name}
        </motion.h3>

        <motion.p
          variants={{
            hidden: { opacity: 0, y: 16 },
            show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
          }}
          className="mt-3.5 max-w-md text-justify text-[14.5px] leading-[1.6] text-[#AFAFAF]"
        >
          {story.body}
        </motion.p>

        <motion.div
          variants={{
            hidden: { opacity: 0, scale: 0.85, y: 12 },
            show: {
              opacity: 1,
              scale: 1,
              y: 0,
              transition: { type: "spring", stiffness: 260, damping: 19, delay: 0.15 },
            },
          }}
          className="mt-6"
        >
          <span className="inline-flex items-center gap-2 rounded-[4px] bg-[#07F468] px-3.5 py-2.5 text-[12.5px] font-bold leading-none text-[#0C0C0C]">
            <span aria-hidden className="text-[10px] leading-none">»</span>
            {story.creed}
          </span>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function CageStories({ onBook }: { onBook: () => void }) {
  return (
    <section id="story" aria-labelledby="story-heading" className="relative px-4 pt-16 sm:px-6 sm:pt-20">
      <div className="mx-auto max-w-6xl space-y-14 sm:space-y-20">
        {/* ── split header band ── */}
        <motion.div
          initial={{ opacity: 0, y: 34 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEW}
          transition={{ duration: 0.8, ease: EASE }}
          className="grid gap-3.5 lg:grid-cols-[1.35fr_1fr]"
        >
          <div className="relative overflow-hidden rounded-[4px] bg-[linear-gradient(115deg,#0ab751_0%,#07f468_38%,#07f468_64%,#0cd960_100%)] p-6 sm:p-9">
            <div aria-hidden className="fc-facet -left-10 top-0 h-full w-2/3 bg-white/10" />
            <div aria-hidden className="fc-facet -right-16 bottom-0 h-full w-1/2 bg-black/10" />

            <h2
              id="story-heading"
              className="fc-display max-w-xl text-3xl text-[#0C0C0C] sm:text-4xl lg:text-[2.9rem] lg:leading-[1.08]"
            >
              Legends aren&apos;t born in stadiums.
            </h2>
          </div>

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

        {/* ── five zigzag story rows ── */}
        {STORIES.map((s, i) => (
          <StoryRow key={s.name} story={s} i={i} />
        ))}

        {/* ── closing row — typographic tile + your chapter ── */}
        <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={VIEW}
            transition={{ type: "spring", stiffness: 150, damping: 20 }}
            className="relative flex min-h-[240px] flex-col justify-center overflow-hidden rounded-[4px] border border-white/10 bg-[#0C0C0C] p-6 sm:p-8 lg:col-span-7"
          >
            <span aria-hidden className="fc-display pointer-events-none absolute right-4 top-2 select-none text-[64px] leading-none text-[#07F468]">»</span>
            <span aria-hidden className="fc-display pointer-events-none absolute bottom-1 left-4 select-none rotate-180 text-[64px] leading-none text-[#07F468]">»</span>
            <p className="fc-display max-w-sm text-[2rem] leading-[1.12] text-white sm:text-[2.5rem]">
              Which one are you <span className="text-[#07F468]">tonight?</span>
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
              Your turn
            </motion.p>
            <motion.p
              variants={{
                hidden: { opacity: 0, y: 16 },
                show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
              }}
              className="mt-3.5 max-w-md text-justify text-[14.5px] leading-[1.6] text-[#AFAFAF]"
            >
              You already know which one you are. Grab your five, lock a slot in
              60 seconds, and step under the floodlights.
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
