#!/usr/bin/env bash
# Faz a cópia lógica das duas BDs RC com o método oficial do Supabase
# (supabase db dump: papéis + esquema + dados, como em
#  supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore),
# comprime e cifra com age. Nada é escrito nas BDs.
#   Uso: scripts/copia.sh <pasta-de-saida>
#   Precisa de: supabase CLI 3.x (usa Docker para o pg_dump), age, gzip,
#               DB_URL_GESTAO, DB_URL_CLIENTES, AGE_RECIPIENT.
set -euo pipefail
SAIDA="${1:?pasta de saída}"
: "${AGE_RECIPIENT:?falta a chave pública age (AGE_RECIPIENT)}"
mkdir -p "$SAIDA"
DIA="$(date -u +%Y-%m-%d)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

copiar() {
  local nome="$1" url="$2" d="$TMP/$1"
  mkdir -p "$d"
  supabase db dump --remote="$url" -f "$d/roles.sql"  --role-only
  supabase db dump --remote="$url" -f "$d/schema.sql"
  # Dados. Fora: histórico do pg_cron (88 MB de registos de execuções, sem valor de
  # negócio) e respostas do pg_net (temporárias). Os jobs (cron.job) ficam incluídos.
  # O Vault NUNCA vai na cópia (o "db dump" exclui o esquema vault): os segredos do
  # Vault têm de ser recriados à mão num restauro — ver scripts/restaurar.sh.
  supabase db dump --remote="$url" -f "$d/data.sql" --use-copy --data-only \
    -x cron.job_run_details -x net._http_response -x net.http_request_queue \
    -x storage.buckets_vectors -x storage.vector_indexes -x storage.buckets_analytics
  # Sanidade: o ficheiro de dados não pode vir vazio.
  test "$(wc -c < "$d/data.sql")" -gt 1000 || { echo "ERRO: data.sql de $nome vazio" >&2; exit 1; }
  tar -C "$TMP" -czf - "$nome" | age -r "$AGE_RECIPIENT" -o "$SAIDA/$nome-$DIA.tar.gz.age"
  echo "$nome: $(du -h "$SAIDA/$nome-$DIA.tar.gz.age" | cut -f1)"
}

copiar rc-gestao   "${DB_URL_GESTAO:?falta DB_URL_GESTAO}"
copiar rc-clientes "${DB_URL_CLIENTES:?falta DB_URL_CLIENTES}"
