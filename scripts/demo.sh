#!/usr/bin/env bash
# Abre a demonstração do Giro com dados fictícios, sem conta e sem sincronizar. Feche com Ctrl+C.
cd "$(dirname "$0")/.." || exit 1
URL=http://localhost:5190/
if curl -s -o /dev/null "$URL"; then echo "A demonstração já está aberta em $URL"; xdg-open "$URL"; exit; fi
VITE_FIREBASE_API_KEY= VITE_FIREBASE_PROJECT_ID= exec npx vite --mode demo --port 5190 --open "$URL"
