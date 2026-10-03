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
echo " Starting Front Page Generator"
echo "==========================================="

# 1. Start the Backend
echo "-> Starting Flask Backend on port 5000..."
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
python3 app.py &
BACKEND_PID=$!

cd ..

# 2. Start the Frontend
echo "-> Starting React Frontend on port 3000..."
cd frontend
npm start &
FRONTEND_PID=$!

cd ..

echo "==========================================="
echo " Servers are running!"
echo " Backend: http://localhost:5000"
echo " Frontend: http://localhost:3000"
echo " Admin: http://localhost:3000/admin"
echo " Press Ctrl+C to stop both servers."
echo "==========================================="

# Keep script running and wait for background jobs
wait
