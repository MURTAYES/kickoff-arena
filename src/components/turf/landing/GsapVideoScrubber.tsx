"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

export const CAGE_CHAPTERS = [
  {
    role: "The gate opens",
    name: "Night falls.",
    epithet: "The cage wakes.",
    body: "Chain-link humming, turf cool from dusk, floodlights snapping white against the Dhaka sky. Step inside — the street fades the second your studs bite.",
    layout: "left" as const,
  },
  {
    role: "The first touch",
    name: "Faster turf.",
    epithet: "Sharper angles.",
    body: "50mm monofilament built to reward one-touch triangles and brave turns. The ball runs true, the walls play back, and half a yard is all the room you need.",
    layout: "center" as const,
  },
  {
    role: "Under 400 lux",
    name: "Zero shadows.",
    epithet: "Pure velocity.",
    body: "Sixteen overhead LED pods turn midnight into matchday. Every nutmeg, every last-ditch slide, every top-corner rocket — lit like a final.",
    layout: "left" as const,
  },
  {
    role: "Five a side",
    name: "No passengers.",
    epithet: "Every touch counts.",
    body: "Five friends, one goal, ninety minutes of non-stop noise. Out here you don't wait for space — you invent it in the tightest corner of the box.",
    layout: "center" as const,
  },
  {
    role: "Last minute",
    name: "Score the winner.",
    epithet: "Own the night.",
    body: "Next goal wins. Legs heavy, lungs burning, five voices screaming for the cutback. This is the moment you replay all week.",
    layout: "left" as const,
  },
];

interface GsapVideoScrubberProps {
  totalFrames?: number;
  framePathPrefix?: string;
  embedded?: boolean;
}

export default function GsapVideoScrubber({
  totalFrames = 506,
  framePathPrefix = "/intro/frames/frame_",
  embedded = false,
}: GsapVideoScrubberProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chapterRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [isFirstFrameLoaded, setIsFirstFrameLoaded] = useState(false);

  const imagesRef = useRef<HTMLImageElement[]>([]);
  const targetFrameRef = useRef(1);
  const currentFrameRef = useRef(1);
  const lastDrawnFrameRef = useRef<number | null>(null);

  const getFrameUrl = useCallback(
    (index: number) => {
      const padded = index.toString().padStart(4, "0");
      return `${framePathPrefix}${padded}.webp`;
    },
    [framePathPrefix]
  );

  // Draw frame using canvas client bounds & cover-fit math (no React re-render per frame)
  const drawFrame = useCallback((frameIdx: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const img = imagesRef.current[frameIdx];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;

    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = targetW / targetH;

    let drawW = targetW;
    let drawH = targetH;
    let offsetX = 0;
    let offsetY = 0;

    if (canvasRatio > imgRatio) {
      drawW = targetW;
      drawH = targetW / imgRatio;
      offsetY = (targetH - drawH) / 2;
    } else {
      drawH = targetH;
      drawW = targetH * imgRatio;
      offsetX = (targetW - drawW) / 2;
    }

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    lastDrawnFrameRef.current = frameIdx;
  }, []);

  // Preload frames progressively
  useEffect(() => {
    let isCancelled = false;
    const images: HTMLImageElement[] = new Array(totalFrames + 1);
    imagesRef.current = images;

    const initialBuffer = Math.min(30, totalFrames);

    const loadSingle = (i: number): Promise<void> => {
      return new Promise((resolve) => {
        const img = new Image();
        img.src = getFrameUrl(i);
        img.onload = () => {
          if (isCancelled) return;
          images[i] = img;
          if (i === 1) {
            setIsFirstFrameLoaded(true);
            drawFrame(1);
          }
          resolve();
        };
        img.onerror = () => {
          if (isCancelled) return;
          images[i] = images[i - 1] || img;
          resolve();
        };
      });
    };

    const runLoader = async () => {
      const firstBatch: Promise<void>[] = [];
      for (let i = 1; i <= initialBuffer; i++) {
        firstBatch.push(loadSingle(i));
      }
      await Promise.all(firstBatch);

      if (isCancelled) return;
      drawFrame(1);

      const batchSize = 16;
      for (let i = initialBuffer + 1; i <= totalFrames; i += batchSize) {
        if (isCancelled) break;
        const batch: Promise<void>[] = [];
        for (let j = i; j < i + batchSize && j <= totalFrames; j++) {
          batch.push(loadSingle(j));
        }
        await Promise.all(batch);
      }
    };

    runLoader();

    return () => {
      isCancelled = true;
    };
  }, [totalFrames, getFrameUrl, drawFrame]);

  // Lenis + GSAP ScrollTrigger setup
  useEffect(() => {
    if (typeof window === "undefined") return;

    gsap.registerPlugin(ScrollTrigger);

    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    const ticker = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);

    const container = containerRef.current;
    if (!container) {
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
      lenis.destroy();
      return;
    }

    const scrubTrigger = ScrollTrigger.create({
      trigger: container,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.1,
      onUpdate: (self) => {
        const p = self.progress;
        const target = Math.max(1, Math.min(totalFrames, Math.round(p * (totalFrames - 1)) + 1));
        targetFrameRef.current = target;
      },
    });

    const ctx = gsap.context(() => {
      const [ch1, ch2, ch3, ch4, ch5] = chapterRefs.current;

      if (ch1) {
        gsap.to(ch1, {
          opacity: 0,
          y: -50,
          scrollTrigger: {
            trigger: container,
            start: "top top",
            end: "14% top",
            scrub: true,
          },
        });
      }

      const middleWindows = [
        { el: ch2, inStart: "15% top", inEnd: "22% top", outStart: "28% top", outEnd: "35% top" },
        { el: ch3, inStart: "36% top", inEnd: "43% top", outStart: "49% top", outEnd: "56% top" },
        { el: ch4, inStart: "54% top", inEnd: "61% top", outStart: "67% top", outEnd: "74% top" },
      ];

      for (const w of middleWindows) {
        if (!w.el) continue;
        gsap.fromTo(
          w.el,
          { opacity: 0, y: 50 },
          {
            opacity: 1,
            y: 0,
            scrollTrigger: {
              trigger: container,
              start: w.inStart,
              end: w.inEnd,
              scrub: true,
            },
          }
        );
        gsap.to(w.el, {
          opacity: 0,
          y: -40,
          scrollTrigger: {
            trigger: container,
            start: w.outStart,
            end: w.outEnd,
            scrub: true,
          },
        });
      }

      if (ch5) {
        gsap.fromTo(
          ch5,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            scrollTrigger: {
              trigger: container,
              start: "73% top",
              end: "81% top",
              scrub: true,
            },
          }
        );
      }
    }, container);

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 300);

    let isRunning = true;
    let rafId: number;

    const loop = () => {
      if (!isRunning) return;

      const target = targetFrameRef.current;
      const current = currentFrameRef.current;
      const delta = target - current;

      if (Math.abs(delta) > 0.03) {
        const next = current + delta * 0.16;
        currentFrameRef.current = next;
        const rounded = Math.round(next);
        if (rounded !== lastDrawnFrameRef.current) {
          drawFrame(rounded);
        }
      } else if (Math.round(current) !== lastDrawnFrameRef.current) {
        currentFrameRef.current = target;
        drawFrame(target);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const onResize = () => {
      if (lastDrawnFrameRef.current) {
        drawFrame(lastDrawnFrameRef.current);
      }
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);

    return () => {
      isRunning = false;
      window.clearTimeout(refreshId);
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      ctx.revert();
      scrubTrigger.kill();
      gsap.ticker.remove(ticker);
      lenis.destroy();
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
    };
  }, [totalFrames, drawFrame]);

  const FirstHeading = embedded ? "h2" : "h1";

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "550vh",
        minHeight: "550vh",
        backgroundColor: "#0C0C0C",
      }}
    >
      {/* Sticky Fullscreen Frame Viewport */}
      <div
        style={{
          position: "sticky",
          top: 0,
          left: 0,
          width: "100%",
          height: "100vh",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0C0C0C",
        }}
      >
        {!isFirstFrameLoaded && (
          <img
            src={getFrameUrl(1)}
            alt="KickOff Arena floodlit turf"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        )}

        <canvas
          ref={canvasRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            display: "block",
          }}
        />

        {/* Cinematic Vignette */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "radial-gradient(circle at center, transparent 35%, rgba(12,12,12,0.88) 100%), linear-gradient(180deg, rgba(12,12,12,0.82) 0%, transparent 22%, transparent 78%, rgba(12,12,12,0.95) 100%)",
          }}
        />

        {/* 5 Choreographed Cage Chapters — pure typography, no numbers or CTAs */}
        {CAGE_CHAPTERS.map((story, idx) => {
          const isCenter = story.layout === "center";
          const Heading = idx === 0 ? FirstHeading : "h3";

          const positionClasses = isCenter
            ? "inset-x-6 sm:inset-x-12 max-w-3xl mx-auto flex flex-col items-center text-center justify-center"
            : "left-6 sm:left-16 lg:left-24 max-w-xl text-left";

          const borderClasses = isCenter ? "" : "border-l-2 border-[#07F468] pl-6 py-2";

          return (
            <div
              key={story.name}
              ref={(el) => {
                chapterRefs.current[idx] = el;
              }}
              className={`pointer-events-none absolute z-10 ${positionClasses} ${idx > 0 ? "opacity-0" : ""}`}
            >
              <div className={borderClasses}>
                <p className={`fc-eyebrow text-xs mb-3 ${isCenter ? "justify-center" : ""}`}>
                  {story.role}
                </p>

                <Heading
                  className={`fc-display text-white uppercase tracking-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] ${
                    isCenter
                      ? "text-4xl sm:text-6xl md:text-7xl leading-[0.95]"
                      : "text-3xl sm:text-5xl md:text-6xl leading-[0.96]"
                  }`}
                >
                  {story.name}{" "}
                  <span className="text-[#07F468] block sm:inline">{story.epithet}</span>
                </Heading>

                <p
                  className={`mt-4 text-sm sm:text-lg text-[#E7E7E3]/90 leading-relaxed font-light drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] ${
                    isCenter ? "max-w-xl mx-auto" : ""
                  }`}
                >
                  {story.body}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
