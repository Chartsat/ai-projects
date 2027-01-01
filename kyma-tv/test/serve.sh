#!/bin/bash
# Σηκώνει εικονικό portal, υπηρεσία και στατικό διακομιστή για τις δοκιμές.
cd "$(dirname "$0")/.."
MODE=${1:-full} PORT=9911 node mock/portal.mjs > /tmp/mock.log 2>&1 < /dev/null & echo $! > /tmp/mock.pid
KYMA_DEV=1 node dist/app/service/index.js > /tmp/svc.log 2>&1 < /dev/null & echo $! > /tmp/svc.pid
(cd dist/app && python3 -m http.server 9912 > /tmp/web.log 2>&1 < /dev/null & echo $! > /tmp/web.pid)
