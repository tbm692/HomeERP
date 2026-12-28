#!/bin/bash
# HomeERP Startup Script
# Starts the API server and Web frontend

set -e

cd /home/node/HomeERP

echo "Starting HomeERP services..."

# Export environment variables
export JWT_SECRET=dev-jwt-secret-0123456789abcdef0123456789abcdef
export COOKIE_SECRET=dev-cookie-secret-0123456789abcdef0123456789abcdef
export NODE_ENV=development
export PORT=3000
export HOST=0.0.0.0
export LOG_LEVEL=debug
export CORS_ORIGIN="http://localhost:5173,http://localhost:3000,http://100.64.100.14:5173,http://100.125.171.23:5173,http://100.125.171.23:3000"
export RATE_LIMIT_MAX=120
export RATE_LIMIT_WINDOW="1 minute"
export API_BASE_URL=http://100.125.171.23:3000
export MQTT_BROKER_URL=mqtt://localhost:1883

# Start API server in background
echo "Starting API server..."
cd /home/node/HomeERP/packages/api
nohup npx tsx --watch=false src/index.ts > /home/node/HomeERP/logs/api.log 2>&1 &
API_PID=$!
echo "API server started with PID $API_PID"

# Wait for API to be ready
echo "Waiting for API server to be ready..."
for i in {1..30}; do
  if curl -s http://localhost:3000/v1/health > /dev/null 2>&1; then
    echo "API server is ready!"
    break
  fi
  sleep 1
done

# Start Web frontend in background
echo "Starting Web frontend..."
cd /home/node/HomeERP/packages/web
nohup npx vite --host 0.0.0.0 --port 5173 > /home/node/HomeERP/logs/web.log 2>&1 &
WEB_PID=$!
echo "Web frontend started with PID $WEB_PID"

# Save PIDs for later management
echo $API_PID > /home/node/HomeERP/api.pid
echo $WEB_PID > /home/node/HomeERP/web.pid

echo ""
echo "HomeERP services started successfully!"
echo "API server: http://100.125.171.23:3000"
echo "Web frontend: http://100.125.171.23:5173"
echo ""
echo "To stop services, run: ./stop.sh"