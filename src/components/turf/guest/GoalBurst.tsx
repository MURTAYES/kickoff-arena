"use client";

// GOAL! celebration for the booking pass — the ball rockets into the top
// corner, the mesh ripples, a burst ring pops and mini-balls scatter.
// Fixed 240x120 stage so the pixel choreography never drifts; flat near-black
// / signature green only, matching the FC27 pass and reference board.

import { motion } from "framer-motion";

export default function GoalBurst() {
  return (
    <div className="goal-burst" aria-hidden="true">
      {/* pitch */}
      <span className="goal-pitch" />

      {/* burst ring where the ball lands */}
      <motion.span
        className="goal-ring"
        initial={{ scale: 0.25, opacity: 0.85 }}
        animate={{ scale: 2.4, opacity: 0 }}
        transition={{ delay: 0.78, duration: 0.55, ease: "easeOut" }}
      />

      {/* the net — ripples on impact */}
      <motion.svg
        className="goal-net"
        viewBox="0 0 120 84"
        initial={{ scale: 1 }}
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ delay: 0.8, duration: 0.45, ease: "easeOut" }}
      >
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`v${i}`} x1={16 + i * 12} y1="8" x2={16 + i * 12} y2="74" stroke="rgba(242,245,251,0.3)" strokeWidth="1.5" />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <line key={`h${i}`} x1="6" y1={17 + i * 12} x2="114" y2={17 + i * 12} stroke="rgba(242,245,251,0.3)" strokeWidth="1.5" />
        ))}
        <rect x="3" y="7" width="114" height="68" rx="7" fill="none" stroke="#f2f5fb" strokeWidth="5" />
      </motion.svg>

      {/* the ball — flies an arc into the net, shrinking with "distance" */}
      <motion.div
        className="goal-ball-wrap"
        initial={{ x: 0, y: 0 }}
        animate={{ x: [0, 76, 146], y: [0, -74, 12], rotate: [0, -200, -380], scale: [1, 1.06, 0.78] }}
        transition={{ delay: 0.18, duration: 0.72, times: [0, 0.55, 1], ease: ["easeOut", "easeIn"] }}
      >
        <svg viewBox="0 0 24 24" className="goal-ball">
          <circle cx="12" cy="12" r="10" fill="#ffffff" stroke="#0C0C0C" strokeWidth="1.5" />
          <circle cx="12" cy="9.6" r="2.5" fill="#0C0C0C" />
          <path d="M6.4 15.8l2.3-1.5 1.6 2.4-1.6 2.3z" fill="#0C0C0C" />
          <path d="M17.6 15.8l-2.3-1.5-1.6 2.4 1.6 2.3z" fill="#0C0C0C" />
        </svg>
      </motion.div>

      {/* word stamp */}
      <motion.span
        className="goal-word"
        initial={{ scale: 0.4, opacity: 0, rotate: -10 }}
        animate={{ scale: 1, opacity: 1, rotate: -3 }}
        transition={{ delay: 0.72, type: "spring", stiffness: 330, damping: 13 }}
      >
        GOOOAL!
      </motion.span>

      {/* mini-ball scatter */}
      {[0, 1, 2, 3].map((i) => (
        <motion.span
          key={i}
          className="goal-mini"
          initial={{ x: 150, y: 52, opacity: 0 }}
          animate={{ x: 150 + [-52, -26, 30, 56][i], y: 52 + [-46, -18, -34, -6][i], opacity: [0, 1, 0] }}
          transition={{ delay: 0.86 + i * 0.05, duration: 0.65, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}
