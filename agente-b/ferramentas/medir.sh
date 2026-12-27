#!/usr/bin/env bash
# Uso: medir.sh <pasta-standalone> <porta> <rota1> [rota2 ...]
# Mede: tempo até a porta responder, RSS em repouso, RSS e tempo por pedido.
set -u
DIR="$1"; PORT="$2"; shift 2
cd "$DIR"
T0=$(date +%s%N)
PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node server.js > /tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/server-$PORT.log 2>&1 &
PID=$!
until curl -s -o /dev/null "http://127.0.0.1:$PORT/" 2>/dev/null; do sleep 0.02; done
T1=$(date +%s%N)
echo "arranque_ate_1a_resposta_ms=$(( (T1-T0)/1000000 ))"
rss(){ awk '/VmRSS/{print $2/1024 " MB"}' /proc/$PID/status; }
sleep 2; echo "rss_apos_1o_pedido: $(rss)"
for r in "$@"; do
  for i in 1 2 3; do
    curl -s -o /dev/null -w "$r tentativa$i: http=%{http_code} tempo=%{time_total}s bytes=%{size_download}\n" "http://127.0.0.1:$PORT$r"
  done
done
echo "rss_apos_pedidos: $(rss)"
# carga: 200 pedidos, 10 em paralelo, na primeira rota
seq 200 | xargs -P10 -I{} curl -s -o /dev/null -w "%{time_total}\n" "http://127.0.0.1:$PORT$1" | sort -n | awk '{a[NR]=$1} END{print "carga 200 pedidos x10: p50="a[int(NR*0.5)]"s p95="a[int(NR*0.95)]"s max="a[NR]"s"}'
echo "rss_apos_carga: $(rss)"
grep -i "VmHWM" /proc/$PID/status
kill $PID; wait $PID 2>/dev/null
