#!/usr/bin/env bash
# KickOff Arena — owner portal "Matchday Noir" → "FC27 AUTHENTIC" token remap.
# One-shot sed over the Owner* tab files + OwnerView. owner.css is rewritten
# by hand separately (structural changes, not just tokens).
set -euo pipefail
cd /home/z/my-project

FILES="src/components/turf/OwnerView.tsx src/components/turf/OwnerDashboard.tsx src/components/turf/OwnerSchedule.tsx src/components/turf/OwnerPricing.tsx src/components/turf/OwnerCanteen.tsx src/components/turf/OwnerExpenses.tsx src/components/turf/OwnerExport.tsx src/components/turf/OwnerCalculator.tsx"

for f in $FILES; do
  sed -i \
    -e 's/#a4da2e/#07F468/g' \
    -e 's/#b5e743/#0ab751/g' \
    -e 's/#7dce0a/#0ab751/g' \
    -e 's/#d3f27e/#97FCC1/g' \
    -e 's/#c8e56f/#97FCC1/g' \
    -e 's/#2a3a05/#0C0C0C/g' \
    -e 's/#17210d/#0C0C0C/g' \
    -e 's/#161e30/#131313/g' \
    -e 's/#10182b/#0C0C0C/g' \
    -e 's/#101a2e/#0C0C0C/g' \
    -e 's/#121a2e/#0C0C0C/g' \
    -e 's/#1a2338/#131313/g' \
    -e 's/#131b2d/#131313/g' \
    -e 's/#222c44/#262626/g' \
    -e 's/#232d47/#262626/g' \
    -e 's/#26314e/#262626/g' \
    -e 's/#2a3550/#2E2E2E/g' \
    -e 's/#2a3552/#2E2E2E/g' \
    -e 's/#f2f5fb/#E7E7E3/g' \
    -e 's/#c9d3ea/#AFAFAF/g' \
    -e 's/#8fa2c9/#AFAFAF/g' \
    -e 's/#5d6c92/#8C8D8A/g' \
    -e 's/#8494ab/#8C8D8A/g' \
    -e 's/#4a5c74/#5c5c5a/g' \
    -e 's/#94a3b8/#8C8D8A/g' \
    -e 's/#64748b/#8C8D8A/g' \
    -e 's/#0a0e18/#0C0C0C/g' \
    -e 's/rgba(164,218,46,/rgba(7,244,104,/g' \
    -e 's/rgba(125,206,10,/rgba(7,244,104,/g' \
    -e 's/rgba(164, 218, 46,/rgba(7, 244, 104,/g' \
    -e 's/rgba(125, 206, 10,/rgba(7, 244, 104,/g' \
    -e 's/font-display/fc-display/g' \
    "$f"
  echo "remapped $f"
done

# kpi cursor fills: slightly calmer green wash on charts
sed -i 's/rgba(7,244,104,0.14)/rgba(7,244,104,0.12)/g' src/components/turf/OwnerDashboard.tsx src/components/turf/OwnerExport.tsx
echo "done"
