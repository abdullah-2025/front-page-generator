#!/bin/bash

# ==============================================================================
# Development Start Script
# Runs both the Flask Backend and React Frontend concurrently.
# Press Ctrl+C to stop both servers gracefully.
# ==============================================================================

# Set up cleanup on exit (Ctrl+C)
cleanup() {
    echo -e "\nStopping servers..."
    # Kill the background processes we started
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    exit 0
}
trap cleanup SIGINT SIGTERM

echo "==========================================="
echo " Starting Cover Page Generator"
echo "==========================================="

BACKEND_PORT="${BACKEND_PORT:-5001}"

# 1. Start the Backend
echo "-> Starting Flask Backend on port $BACKEND_PORT..."
cd backend

# Activate virtual environment if it exists
if [ -d "venv" ]; then
    source venv/bin/activate
elif [ -d ".venv" ]; then
    source .venv/bin/activate
fi

# Make sure we load the local .env
if [ -f .env ]; then
    set -a
    source .env
    set +a
fi
# Force the local launcher into development mode even if production variables
# were previously pulled into the shell or backend/.env.
VERCEL_ENV=development APP_ENV=development PORT="$BACKEND_PORT" python3 app.py &
BACKEND_PID=$!

cd ..

# 2. Start the Frontend
echo "-> Starting React Frontend on port 3000..."
cd frontend

# Keep compatibility with developers who already use frontend/.env or frontend/.env.local.
if [ -f .env.local ]; then
    set -a
    source .env.local
    set +a
elif [ -f .env ]; then
    set -a
    source .env
    set +a
fi

# Local development uses backend/.env as the single source of truth. Only
# copy values that are safe to expose in the browser; the service-role key
# must remain available to the backend process only.
export REACT_APP_SUPABASE_URL="${REACT_APP_SUPABASE_URL:-${SUPABASE_URL:-}}"
export REACT_APP_SUPABASE_ANON_KEY="${REACT_APP_SUPABASE_ANON_KEY:-${SUPABASE_ANON_KEY:-}}"
export REACT_APP_ADMIN_EMAIL="${REACT_APP_ADMIN_EMAIL:-${ADMIN_EMAIL:-}}"

# Follow the local backend port unless an API URL was explicitly configured.
export REACT_APP_API_URL="${REACT_APP_API_URL:-http://localhost:$BACKEND_PORT}"

missing_frontend_vars=()
[[ -z "$REACT_APP_SUPABASE_URL" || "$REACT_APP_SUPABASE_URL" == *"your-project-id"* ]] && missing_frontend_vars+=("SUPABASE_URL")
[[ -z "$REACT_APP_SUPABASE_ANON_KEY" || "$REACT_APP_SUPABASE_ANON_KEY" == your-* ]] && missing_frontend_vars+=("SUPABASE_ANON_KEY")
[[ -z "$REACT_APP_ADMIN_EMAIL" || "$REACT_APP_ADMIN_EMAIL" == your-* ]] && missing_frontend_vars+=("ADMIN_EMAIL")

if [ ${#missing_frontend_vars[@]} -gt 0 ]; then
    echo "Configuration error: Supabase frontend settings are missing: ${missing_frontend_vars[*]}"
    echo "Configure backend/.env or frontend/.env using the matching .env.example file."
    kill "$BACKEND_PID" 2>/dev/null
    exit 1
fi

npm start &
FRONTEND_PID=$!

cd ..

echo "==========================================="
echo " Servers are running!"
echo " Backend: http://localhost:$BACKEND_PORT"
echo " Frontend: http://localhost:3000"
echo " Admin: http://localhost:3000/admin"
echo " Press Ctrl+C to stop both servers."
echo "==========================================="

# Keep script running and wait for background jobs
wait
