#!/usr/bin/env python3
"""One-time mechanical remap of loud AI-slop accent colors in the KickOff
admin components to the flat 'Night Ledger' semantic palette.
Only unambiguous token substrings are replaced; contextual edits are done
separately by hand."""
import pathlib

ROOT = pathlib.Path("/home/z/my-project/src/components/turf")

FILES = [
    "OwnerView.tsx", "OwnerDashboard.tsx", "OwnerSchedule.tsx", "OwnerPricing.tsx",
    "OwnerCanteen.tsx", "OwnerCalculator.tsx", "OwnerExpenses.tsx", "OwnerExport.tsx",
    "SafeView.tsx",
]

MAP = {
    # money/status semantics
    "text-[#b9e86a]": "text-[#4cc38a]",
    "text-[#a8e04a]": "text-[#4cc38a]",
    "text-[#ff8fb9]": "text-[#e5484d]",
    "!text-[#ff8fb9]": "!text-[#e5484d]",
    "text-[#fbbf24]": "text-[#d2992a]",
    "text-[#7db8ff]": "text-[#5f9dd6]",
    "text-[#d8f5a3]": "text-[#e8eaf0]",
    # tints
    "bg-[rgba(245,158,11,0.08)]": "bg-[rgba(210,153,42,0.1)]",
    "border-[rgba(245,158,11,0.3)]": "border-[rgba(210,153,42,0.35)]",
    "bg-[rgba(245,158,11,0.14)]": "bg-[rgba(210,153,42,0.14)]",
    "border-[rgba(245,158,11,0.4)]": "border-[rgba(210,153,42,0.4)]",
    "bg-[#1b7fee]": "bg-[#5f9dd6]",
    "bg-[#7dce0a]": "bg-[#a4da2e]",
    "hover:bg-[rgba(27,127,238,0.2)]": "hover:bg-[rgba(95,157,214,0.18)]",
    "hover:bg-[rgba(240,36,117,0.18)]": "hover:bg-[rgba(229,72,77,0.16)]",
    "hover:bg-[rgba(240,36,117,0.16)]": "hover:bg-[rgba(229,72,77,0.16)]",
    "hover:!bg-[rgba(240,36,117,0.16)]": "hover:!bg-[rgba(229,72,77,0.16)]",
    "bg-[rgba(240,36,117,0.14)]": "bg-[rgba(229,72,77,0.14)]",
    "bg-[rgba(125,206,10,0.07)]": "bg-[rgba(164,218,46,0.08)]",
    "border-[rgba(125,206,10,0.3)]": "border-[rgba(164,218,46,0.3)]",
    "text-[#d91c66]": "text-[#d5185f]",
    "bg-[#f02475]": "bg-[#d5185f]",
    "hover:bg-[#8fdd1a]": "hover:bg-[#b2e43c]",
    "bg-[#7dce0a] hover:bg-[#8fdd1a]": "bg-[#a4da2e] hover:bg-[#b2e43c]",
    "text-[#f02475]": "text-[#9aa1b0]",
    "hover:border-[#f02475]": "hover:border-[#d5185f]",
    "hover:text-[#ff8fb9]": "hover:text-[#e5484d]",
}

for name in FILES:
    p = ROOT / name
    src = p.read_text()
    out = src
    for old, new in MAP.items():
        out = out.replace(old, new)
    if out != src:
        p.write_text(out)
        print(f"{name}: {sum(1 for a in MAP if a in src)} tokens touched")
    else:
        print(f"{name}: clean")
print("done")
