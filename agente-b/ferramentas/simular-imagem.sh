#!/usr/bin/env bash
# Repete, sem Docker, o passo de normalização e o CMD do Dockerfile sobre um build já feito.
# Uso: simular-imagem.sh <pasta-da-app-com-.next> <pasta-out> <porta> <rota> <ficheiro-env>
set -eu
APP="$1"; OUT="$2"; PORT="$3"; ROTA="$4"; ENVF="$5"
rm -rf "$OUT"; cd "$APP"
SERVER_JS=$(find .next/standalone -maxdepth 2 -name server.js -not -path '*/node_modules/*' | head -n1)
SERVER_DIR=$(dirname "$SERVER_JS"); REL=${SERVER_DIR#.next/standalone}; REL=${REL#/}
mkdir -p "$OUT"; cp -a .next/standalone/. "$OUT"/
rm -rf "$OUT/${REL:-.}/.next/static" "$OUT/${REL:-.}/public"
mkdir -p "$OUT/${REL:-.}/.next"; cp -a .next/static "$OUT/${REL:-.}/.next/static"
[ -d public ] && cp -a public "$OUT/${REL:-.}/public"
echo "${REL:-.}" > "$OUT/.server-dir"
echo "server-dir=$(cat $OUT/.server-dir) tamanho=$(du -sh "$OUT" | cut -f1)"
set -a; . "$ENVF"; set +a
( cd "$OUT/$(cat $OUT/.server-dir)" && NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$PORT exec node server.js >/dev/null 2>&1 ) &
until (exec 3<>/dev/tcp/127.0.0.1/$PORT) 2>/dev/null; do sleep 0.05; done
CSS=$(curl -s "http://127.0.0.1:$PORT$ROTA" | grep -oE '/_next/static/[^"]+\.css' | head -1)
curl -s -o /dev/null -w "pagina $ROTA: http=%{http_code}\n" "http://127.0.0.1:$PORT$ROTA"
curl -s -o /dev/null -w "estatico $CSS: http=%{http_code} cache=%header{cache-control}\n" "http://127.0.0.1:$PORT$CSS"
curl -s -o /dev/null -w "manifest: http=%{http_code}\n" "http://127.0.0.1:$PORT/manifest.webmanifest"
pkill -f "PORT=$PORT" 2>/dev/null || true; fuser -k $PORT/tcp >/dev/null 2>&1 || kill $(lsof -t -i:$PORT 2>/dev/null) 2>/dev/null || true
