#!/bin/bash
# WFA — Work From AI Quick Start / Stop / Tunnel
# ==============================================================
# Usage:
#   ./wfa.sh                          # Run interactively
#   ./wfa.sh --daemon                 # Background daemon
#   ./wfa.sh --stop                   # Stop daemon
#   ./wfa.sh --ngrok                  # Run with ngrok tunnel
# ==============================================================

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="/tmp/wfa.pid"
NGROK_PID_FILE="/tmp/wfa-ngrok.pid"
PORT="${WFA_PORT:-3371}"
RUN_CMD="npx tsx $SCRIPT_DIR/src/main.ts"

case "${1:-}" in
  --stop)
    echo "Stopping WFA..."
    if [ -f "$PID_FILE" ]; then
      kill "$(cat "$PID_FILE")" 2>/dev/null
      rm "$PID_FILE" 2>/dev/null
    fi
    if [ -f "$NGROK_PID_FILE" ]; then
      kill "$(cat "$NGROK_PID_FILE")" 2>/dev/null
      rm "$NGROK_PID_FILE" 2>/dev/null
    fi
    lsof -ti :"$PORT" 2>/dev/null | xargs kill 2>/dev/null
    echo "Done."
    exit 0
    ;;

  --daemon)
    echo "Starting WFA as daemon..."
    nohup $RUN_CMD > /tmp/wfa.log 2>&1 &
    echo $! > "$PID_FILE"
    echo "PID: $(cat "$PID_FILE")"
    echo "Logs: tail -f /tmp/wfa.log"
    exit 0
    ;;

  --ngrok)
    echo "Starting WFA with ngrok tunnel..."
    $RUN_CMD &
    SERVER_PID=$!
    echo "$SERVER_PID" > "$PID_FILE"
    sleep 2

    echo "Starting ngrok..."
    ngrok http "$PORT" --log=stdout > /tmp/wfa-ngrok.log 2>&1 &
    echo $! > "$NGROK_PID_FILE"
    sleep 3

    NGROK_URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null \
      | python3 -c "import sys,json; print(json.load(sys.stdin)['tunnels'][0]['public_url'])" 2>/dev/null) \
      || NGROK_URL="check http://127.0.0.1:4040"

    echo ""
    echo "  Local:    http://localhost:$PORT"
    echo "  Remote:   $NGROK_URL"
    echo "  Dashboard: http://127.0.0.1:4040"
    echo ""
    echo "  Update your Siri Shortcut URL to the remote"
    echo "  URL above to use from anywhere!"
    echo ""
    echo "  Press Ctrl+C to stop both."

    trap "kill $SERVER_PID 2>/dev/null; rm -f $PID_FILE $NGROK_PID_FILE 2>/dev/null; exit 0" INT TERM
    wait
    ;;

  *)
    $RUN_CMD
    ;;
esac
