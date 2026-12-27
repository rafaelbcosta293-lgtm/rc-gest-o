#!/usr/bin/env bash
# Uso: arranque.sh <pasta-com-server.js> <porta> <rota>
# Separa: tempo até a porta abrir (processo Node pronto) e tempo do 1.º pedido (frio) à rota.
DIR="$1"; PORT="$2"; ROTA="$3"
cd "$DIR"
T0=$(date +%s%N)
PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node server.js >/dev/null 2>&1 &
PID=$!
until (exec 3<>/dev/tcp/127.0.0.1/$PORT) 2>/dev/null; do sleep 0.01; done
T1=$(date +%s%N)
R=$(curl -s -o /dev/null -w "http=%{http_code} tempo=%{time_total}s" "http://127.0.0.1:$PORT$ROTA")
T2=$(date +%s%N)
echo "porta_aberta_ms=$(( (T1-T0)/1000000 )) primeiro_pedido[$ROTA]: $R total_frio_ms=$(( (T2-T0)/1000000 )) rss=$(awk '/VmRSS/{printf "%.0f MB", $2/1024}' /proc/$PID/status)"
kill $PID; wait $PID 2>/dev/null
