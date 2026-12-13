#!/bin/sh
# Container entry point on Cloudflare (ADR-0036).
#   ROLE=tick  runs every background job once and exits (started by the Cron Trigger).
#   otherwise  applies pending migrations, then runs the api (127.0.0.1:3001) and the site (0.0.0.0:3000);
#              if either process stops, the container stops so Cloudflare starts a fresh one.
set -e

if [ "$ROLE" = "tick" ]; then
  cd /app/api && exec node dist/main.js
fi

cd /app/api
node dist/shared/db/migrate.js

ROLE=api HOST=127.0.0.1 PORT=3001 node dist/main.js &
API_PID=$!

cd /app/web
PORT=3000 HOSTNAME=0.0.0.0 node apps/web/server.js &
WEB_PID=$!

trap 'kill $API_PID $WEB_PID 2>/dev/null' TERM INT
# Wait for the first of the two to exit, then stop the other.
while kill -0 $API_PID 2>/dev/null && kill -0 $WEB_PID 2>/dev/null; do sleep 2; done
kill $API_PID $WEB_PID 2>/dev/null || true
exit 1
