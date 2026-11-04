#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
workspace_url="http://127.0.0.1:5173"
workspace_health=$(curl --max-time 2 -fsS "$workspace_url/api/health" 2>/dev/null || true)
if [[ "$workspace_health" == *'"runtime":"unified-next"'* ]]; then
  open "$workspace_url"
  exit 0
fi
if lsof -tiTCP:5173 -sTCP:LISTEN >/dev/null; then
  print 'Port 5173 is in use by another app or the earlier standalone server. Stop it, then run this launcher again.'
  read -k 1
  exit 1
fi
npm run build
(open "$workspace_url" &)
exec npm start -- --hostname 127.0.0.1 --port 5173
