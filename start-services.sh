#!/usr/bin/env bash
# HomeERP dev services — starts API + Web with hot reload (live editing).
# Idempotent: skips services that are already listening.
set -u
cd "$(dirname "$0")"

# Load env vars (JWT_SECRET etc.) from packages/api/.env
if [ -f packages/api/.env ]; then
  while IFS='=' read -r k v; do
    case "$k" in ''|'#'*) continue;; esac
    export "$k=$v"
  done < <(grep -E '^[A-Z_]+=' packages/api/.env)
fi

port_open() { (exec 3<>/dev/tcp/127.0.0.1/$1) 2>/dev/null && { exec 3<&-; exec 3>&-; return 0; } || return 1; }

start_if_free() {
  local port=$1 name=$2 dir=$3 cmd=$4 log=$5
  if port_open "$port"; then
    echo "[$name] already running on :$port — skipping"
  else
    echo "[$name] starting on :$port ..."
    (cd "$dir" && setsid nohup $cmd > "$log" 2>&1 &)
    sleep 2
    if port_open "$port"; then echo "[$name] up on :$port"; else echo "[$name] FAILED — check $log"; fi
  fi
}

start_if_free 3000 "api"  packages/api  "npm run dev" /tmp/homeerp-api.log
start_if_free 5173 "web"  packages/web  "npm run dev -- --host 0.0.0.0" /tmp/homeerp-web.log

echo
echo "API : http://localhost:3000/v1/health"
echo "Web : http://localhost:5173"
