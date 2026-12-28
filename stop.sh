#!/bin/bash
# HomeERP Stop Script
# Stops the API server and Web frontend

cd /home/node/HomeERP

echo "Stopping HomeERP services..."

# Stop API server
if [ -f api.pid ]; then
  API_PID=$(cat api.pid)
  if kill -0 $API_PID 2>/dev/null; then
    echo "Stopping API server (PID $API_PID)..."
    kill $API_PID
  fi
  rm api.pid
fi

# Stop Web frontend
if [ -f web.pid ]; then
  WEB_PID=$(cat web.pid)
  if kill -0 $WEB_PID 2>/dev/null; then
    echo "Stopping Web frontend (PID $WEB_PID)..."
    kill $WEB_PID
  fi
  rm web.pid
fi

# Also kill any remaining processes on ports 3000 and 5173
pkill -f "tsx.*src/index.ts" 2>/dev/null || true
pkill -f "vite.*port 5173" 2>/dev/null || true

echo "HomeERP services stopped."