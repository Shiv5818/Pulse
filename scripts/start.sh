#!/usr/bin/env bash
# ═══════════════════════════════════════════════════
# Pulse Platform — Quick Start Script
# ═══════════════════════════════════════════════════

set -e
PULSE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PULSE_DIR"

echo ""
echo "██████╗ ██╗   ██╗██╗     ███████╗███████╗"
echo "██╔══██╗██║   ██║██║     ██╔════╝██╔════╝"
echo "██████╔╝██║   ██║██║     ███████╗█████╗  "
echo "██╔═══╝ ██║   ██║██║     ╚════██║██╔══╝  "
echo "██║     ╚██████╔╝███████╗███████║███████╗"
echo "╚═╝      ╚═════╝ ╚══════╝╚══════╝╚══════╝"
echo ""
echo "  AI Health Ecosystem — Starting up..."
echo ""

# ── Check .env ──────────────────────────────────────────────
if [ ! -f .env ]; then
  echo "⚠️  .env not found. Copying from .env.example..."
  cp .env .env 2>/dev/null || true
fi

# ── Check Docker ────────────────────────────────────────────
if ! command -v docker &>/dev/null; then
  echo "❌ Docker not found. Please install Docker Desktop."
  exit 1
fi
if ! docker info &>/dev/null; then
  echo "❌ Docker daemon is not running. Please start Docker Desktop."
  exit 1
fi

ACTION=${1:-up}

case "$ACTION" in
  up)
    echo "🚀  Starting all services..."
    echo ""
    docker compose --env-file .env up --build -d
    echo ""
    echo "✅  Pulse is running!"
    echo ""
    echo "  🌐  Frontend:       http://localhost:3000"
    echo "  🔀  API Gateway:    http://localhost:80"
    echo "  🐰  RabbitMQ UI:    http://localhost:15672  (pulse / pulsepass)"
    echo ""
    echo "  Service ports:"
    echo "    Auth         → :8001   User         → :8002"
    echo "    Fitness      → :8003   Nutrition    → :8004"
    echo "    DermaCare    → :8005   Mental       → :8006"
    echo "    AI Coach     → :8007   Health Score → :8008"
    echo ""
    ;;
  down)
    echo "🛑  Stopping all services..."
    docker compose down
    echo "✅  Done."
    ;;
  restart)
    echo "🔄  Restarting services..."
    docker compose down && docker compose --env-file .env up --build -d
    ;;
  logs)
    SERVICE=${2:-""}
    if [ -n "$SERVICE" ]; then
      docker compose logs -f "$SERVICE"
    else
      docker compose logs -f
    fi
    ;;
  clean)
    echo "🧹  Removing all containers, volumes, and images..."
    docker compose down -v --rmi local
    echo "✅  Clean complete."
    ;;
  status)
    docker compose ps
    ;;
  *)
    echo "Usage: $0 [up|down|restart|logs [service]|clean|status]"
    ;;
esac
