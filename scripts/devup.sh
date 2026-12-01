#!/bin/bash
# Ensure the Next dev server is running; if not, start it and wait until ready.
# Usage: scripts/devup.sh   (prints "READY" on success)
PORT=3000
if curl -s -o /dev/null --max-time 3 "http://localhost:$PORT/" ; then
  echo "ALREADY-UP"; exit 0
fi
cd /home/z/my-project
setsid nohup ./node_modules/.bin/next dev -p $PORT > dev.log 2>&1 < /dev/null &
disown
for i in $(seq 1 45); do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "http://localhost:$PORT/" 2>/dev/null)
  if [ "$code" = "200" ]; then
    echo "READY"
    exit 0
  fi
  sleep 1
done
echo "FAILED-TO-START"
exit 1
