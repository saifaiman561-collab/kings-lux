#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  Kings Lux Store v2.1.0 — Production Deploy"
echo "=================================================="

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

FIREBASE_PROJECT_ID="majestic-kit-l01dl"
FIRESTORE_DB_ID="ai-studio-kingsluxstore-0384467f-9cc5-414b-8202-c764960d967d"

echo "[1/5] Validating ESLint rules, TypeScript types & test suite..."
npx eslint firestore.rules
npm run lint
npx tsx --test src/utils/*.test.ts firestore.rules.test.ts

echo "[2/5] Building optimized production bundle (dist/)..."
npm run build

echo "[3/5] Deploying Firestore security rules & hosting to project: $FIREBASE_PROJECT_ID"
npx --yes firebase-tools deploy --only firestore:rules,hosting --project "$FIREBASE_PROJECT_ID"

echo "[4/5] Verifying Android release archive..."
if [ -f "public/kings-lux-android-app.zip" ]; then
  echo "Verified: public/kings-lux-android-app.zip present."
fi

echo "[5/5] Deployment completed!"
echo "Firebase Project: $FIREBASE_PROJECT_ID"
echo "Firestore DB ID:  $FIRESTORE_DB_ID"
echo "Live Store App:   https://ais-pre-pufzn2ayvadjxmmckcxyz4-705842925957.europe-west1.run.app"
echo "Run Node server:  NODE_ENV=production PORT=3000 npm start"
