#!/usr/bin/env bash
# Gera edge/tarefas-rc/index.ts a partir do código da app (ramo rc-atual).
# Uso: construir.sh <pasta-com-o-código-da-app>
# Corre sempre que o código de lib/appClientes ou lib/data/*Sms mudar.
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "${1:?indica a pasta do código da app}" && pwd)"
ESBUILD="${ESBUILD:-npx --yes esbuild@0.25}"
$ESBUILD "$AQUI/fonte/entrada.ts" --bundle --format=esm --platform=neutral --target=es2022 \
  --alias:@="$APP" --alias:react="$AQUI/fonte/react-cache.ts" --main-fields=module,main \
  --external:@supabase/supabase-js --external:'node:*' \
  --outfile="$AQUI/.corpo.js" --log-level=warning
{
  echo '// @ts-nocheck — GERADO por construir.sh a partir do código da app; não editar à mão.'
  cat "$AQUI/fonte/deno-cabeca.ts"
  # O plano Free das Edge Functions corta cada execução aos 150 s (relógio).
  # Com o telemóvel desligado, 3 tentativas x (15 s + 55 s de espera) passam
  # disso; com 40 s de espera o pior caso fica em ~125 s.
  sed -e 's#from "@supabase/supabase-js"#from "npm:@supabase/supabase-js@2.116.0"#g' \
      -e 's#^var ESPERA_ENTRE_TENTATIVAS_MS = 55e3;#var ESPERA_ENTRE_TENTATIVAS_MS = 40e3;#' "$AQUI/.corpo.js"
  echo 'Deno.serve((req: Request) => tratar(req))'
} > "$AQUI/index.ts"
grep -q "ESPERA_ENTRE_TENTATIVAS_MS = 40e3" "$AQUI/index.ts" || { echo "ERRO: não consegui ajustar a espera entre tentativas" >&2; exit 1; }
rm -f "$AQUI/.corpo.js"
echo "OK: $AQUI/index.ts ($(wc -c < "$AQUI/index.ts") bytes)"
