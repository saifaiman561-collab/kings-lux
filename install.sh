#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  Kings Lux Store v2.1.1 — Installer"
echo "=================================================="

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js (>= 20) is required."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "Error: npm is required."
  exit 1
fi

echo "[1/4] Installing npm dependencies..."
npm install

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  echo "[2/4] Creating .env from .env.example (please fill GEMINI_API_KEY & ADMIN_PASSCODE)..."
  cp .env.example .env
else
  echo "[2/4] .env already exists (or no .env.example found)."
fi

echo "[3/4] Running TypeScript & Firestore security tests..."
npm run lint
npx tsx --test src/utils/*.test.ts firestore.rules.test.ts

echo "[4/4] Building production client bundle..."
npm run build

echo ""
echo "Installation completed successfully for Kings Lux Store v2.1.1!"
echo "Start production server:  NODE_ENV=production npm start"
echo "Start development server: npm run dev"
