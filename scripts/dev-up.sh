#!/bin/bash
# Start dev server, wait for readiness, warm all routes so browser checks are fast.
cd /home/z/my-project
if pgrep -f "next dev" > /dev/null; then
  echo "server already running"
else
  setsid nohup ./node_modules/.bin/next dev -p 3000 > dev.log 2>&1 < /dev/null &
  disown
  echo "server launched"
fi
# wait for readiness
for i in $(seq 1 40); do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 20 http://localhost:3000/ 2>/dev/null)
  [ "$code" = "200" ] && echo "ready after $i probes" && break
  sleep 3
done
# warm every route/API used by the UI (server-side compile)
for path in / /owner /#book /api/config /api/owner/session /api/availability; do
  curl -s -o /dev/null -w "%{http_code} $path\n" --max-time 60 "http://localhost:3000${path/#\/#book//}" 2>/dev/null
done
curl -s -o /dev/null -w "%{http_code} /api/availability?date=2026-11-13\n" --max-time 60 "http://localhost:3000/api/availability?date=2026-11-13&duration=60"
echo "warm done; server status: $(pgrep -f 'next dev' > /dev/null && echo ALIVE || echo DEAD)"
