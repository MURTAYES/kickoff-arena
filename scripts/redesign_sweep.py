#!/usr/bin/env python3
"""Matchday Noir sweep — batch-replace light-theme inline colors in the 7 owner
panel components (OwnerView shell already hand-edited; GuestView/Landing done).
On-lime surfaces keep their dark ink: #17210d / #2a3a05 / #161e30 are NOT
replaced in files where they sit on lime cards (Dashboard, Schedule)."""
import pathlib

BASE = pathlib.Path("/home/z/my-project/src/components/turf")

# replacements applied to every panel file
COMMON = {
    # text: dark ink -> light ink
    'text-[#10182b]': 'text-[#f2f5fb]',
    'text-[#64748b]': 'text-[#8fa2c9]',
    'text-[#94a3b8]': 'text-[#5d6c92]',
    'text-[#8494ab]': 'text-[#5d6c92]',
    'text-[#9aa8bd]': 'text-[#5d6c92]',
    'text-[#334155]': 'text-[#c9d3ea]',
    'text-[#4a5c74]': 'text-[#5d6c92]',
    'text-[#b45309]': 'text-[#e3c078]',
    'text-[#15803d]': 'text-[#4ade80]',
    'text-[#b6ccf7]': 'text-[#9cc3f7]',
    'text-[#1d4ed8]': 'text-[#9cc3f7]',
    'text-[#2563eb]': 'text-[#9cc3f7]',
    'text-[#4d7c0f]': 'text-[#a4da2e]',
    'text-[#92600a]': 'text-[#e3c078]',
    'text-[#c81e50]': 'text-[#ff5c93]',
    # accent normalization
    '#a8e04a': '#a4da2e',
    # chart / semantic fills: azure brand blue, brighter greens for dark bg
    '"#2563eb"': '"#1b7fee"',
    '#3b82f6': '#1b7fee',
    'dot: "#2563eb"': 'dot: "#1b7fee"',
    # surfaces
    'bg-white ': 'bg-[#10182b] ',
    'bg-white"': 'bg-[#10182b]"',
    'bg-[#f3f7ec]': 'bg-[#131b2d]',
    'bg-[#f1f5e8]': 'bg-[#131b2d]',
    'bg-[#f0f8dc]': 'bg-[#131b2d]',
    'bg-[#eef2e2]': 'bg-[#131b2d]',
    'bg-[#e9f0d8]': 'bg-[#131b2d]',
    'bg-[#f8faee]': 'bg-[#131b2d]',
    'bg-[#fdeef4]': 'bg-[rgba(240,36,117,0.12)]',
    'bg-[#e9f1fb]': 'bg-[rgba(59,130,246,0.12)]',
    'bg-[#fdf6e8]': 'bg-[rgba(210,153,42,0.12)]',
    'bg-[#0d1526]': 'bg-[#0a0e18]',
    'bg-[#26314e]': 'bg-[#1a2338]',
    'hover:bg-[#f8faee]': 'hover:bg-[#131b2d]',
    # borders
    'border-[#e4ebd5]': 'border-[#222c44]',
    'border-[#dbe4c8]': 'border-[#2a3550]',
    'border-[#dbe6c2]': 'border-[#2a3550]',
    'border-[#c9d6a9]': 'border-[#2a3550]',
    'border-[#eef2e2]': 'border-[#1a2338]',
    'border-[#e9f0d8]': 'border-[#222c44]',
    'border-[#d4dfc0]': 'border-[#2a3550]',
    'border-[#cde98c]': 'border-[rgba(164,218,46,0.3)]',
    'divide-[#e4ebd5]': 'divide-[#222c44]',
}

FILES = [
    "OwnerDashboard.tsx",
    "OwnerSchedule.tsx",
    "OwnerPricing.tsx",
    "OwnerCanteen.tsx",
    "OwnerCalculator.tsx",
    "OwnerExpenses.tsx",
    "OwnerExport.tsx",
]

total = 0
for name in FILES:
    p = BASE / name
    src = p.read_text()
    n = 0
    for old, new in COMMON.items():
        c = src.count(old)
        if c:
            src = src.replace(old, new)
            n += c
    p.write_text(src)
    total += n
    print(f"{name}: {n} replacements")

print(f"TOTAL: {total}")
