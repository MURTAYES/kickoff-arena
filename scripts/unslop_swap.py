#!/usr/bin/env python3
"""Migrate owner panels from the old navy theme to the light 'reference' theme.

Mechanical, context-aware class-token swaps inside className strings.
Bare `text-white` is kept ONLY on lines where it sits on an intentional
colored/navy background (pink buttons, navy chips, lime-strip chips).
"""
import re
from pathlib import Path

BASE = Path("/home/z/my-project/src/components/turf")
FILES = [
    "OwnerSchedule.tsx",
    "OwnerExpenses.tsx",
    "OwnerPricing.tsx",
    "OwnerCanteen.tsx",
    "OwnerCalculator.tsx",
    "OwnerExport.tsx",
    "OwnerDashboard.tsx",
    "OwnerView.tsx",
]

# ordered token swaps (longest/most specific first where needed)
HEX_SWAPS = [
    # text tokens
    ("text-[#f2f5fb]", "text-[#10182b]"),
    ("text-[#8fa2c9]", "text-[#64748b]"),
    ("text-[#6e7fa5]", "text-[#94a3b8]"),
    ("text-[#4cc38a]", "text-[#15803d]"),
    ("text-[#d2992a]", "text-[#b45309]"),
    ("text-[#e3c078]", "text-[#b45309]"),
    ("text-[#bfe86a]", "text-[#4d7c0f]"),
    ("text-[#a8e04a]", "text-[#4d7c0f]"),
    ("text-[#ff8ab8]", "text-[#be185d]"),
    ("text-[#b5d3ee]", "text-[#1d4ed8]"),
    ("text-[#a9cbef]", "text-[#1d4ed8]"),
    ("text-[#c8e56f]", "text-[#3f6212]"),
    ("text-[#5f9dd6]", "text-[#2563eb]"),
    # backgrounds
    ("bg-[#101829]", "bg-[#f3f7ec]"),
    ("bg-[#141c31]", "bg-white"),
    ("bg-[#1f2a44]", "bg-[#e9f0d8]"),
    ("bg-[#182238]", "bg-[#eef3e0]"),
    ("bg-[#0b1120]", "bg-[#f1f4ea]"),
    # borders
    ("border-[#232d47]", "border-[#e4ebd5]"),
    ("border-[#2a3552]", "border-[#dbe4c8]"),
    ("border-[#1f2a44]", "border-[#eef2e2]"),
    ("border-[#3a4770]", "border-[#c9d6a9]"),
    ("border-[#1a2440]", "border-[#eef2e2]"),
    # white-alpha tokens (were on navy canvas)
    ("bg-white/3", "bg-[#f3f7ec]"),
    ("bg-white/5", "bg-[#f3f7ec]"),
    ("bg-white/10", "bg-[#e9f0d8]"),
    ("border-white/6", "border-[#eef2e2]"),
    ("border-white/8", "border-[#e4ebd5]"),
    ("border-white/10", "border-[#e4ebd5]"),
    ("border-white/12", "border-[#e4ebd5]"),
    ("border-white/18", "border-[#d4dfc0]"),
    ("border-white/20", "border-[#d4dfc0]"),
    ("border-white/25", "border-[#d4dfc0]"),
    ("text-white/18", "text-[#9aa8bd]"),
    ("text-white/20", "text-[#9aa8bd]"),
    ("text-white/25", "text-[#9aa8bd]"),
    ("text-white/30", "text-[#9aa8bd]"),
    ("text-white/35", "text-[#8494ab]"),
    ("text-white/40", "text-[#8494ab]"),
    ("text-white/45", "text-[#8494ab]"),
    ("text-white/50", "text-[#64748b]"),
    ("text-white/55", "text-[#64748b]"),
    ("text-white/60", "text-[#64748b]"),
    ("text-white/65", "text-[#4a5c74]"),
    ("text-white/70", "text-[#4a5c74]"),
    # hovers
    ("hover:bg-[#1f2a44]", "hover:bg-[#e9f0d8]"),
    ("hover:bg-[#1a2440]", "hover:bg-[#fdeef4]"),
    ("hover:!text-white", "hover:!text-[#10182b]"),
    ("hover:text-white", "hover:text-[#10182b]"),
]

# bare text-white stays on intentional colored backgrounds
SKIP_SUBSTR = [
    "bg-[#f02475]",
    "bg-[#161e30]",
    "bg-[#232e4a]",
    "bg-[#0d1526]",
    "bg-[#10182b]",
]

for fname in FILES:
    p = BASE / fname
    src = p.read_text()
    out_lines = []
    for line in src.splitlines():
        for old, new in HEX_SWAPS:
            line = line.replace(old, new)
        if "text-white" in line and not any(s in line for s in SKIP_SUBSTR):
            line = line.replace("text-white", "text-[#10182b]")
        out_lines.append(line)
    p.write_text("\n".join(out_lines) + "\n")
    print(f"swapped {fname}")
print("done")
