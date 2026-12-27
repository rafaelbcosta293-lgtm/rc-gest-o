#!/usr/bin/env bash
# Restaura UMA cópia para um projeto Supabase NOVO e vazio (nunca por cima da produção).
#   Uso: scripts/restaurar.sh <ficheiro.tar.gz.age> <chave-privada-age.txt> <DB_URL_DO_PROJETO_NOVO>
# Passos seguintes (manuais), depois de restaurar:
#   1. Recriar os segredos do Vault (só nomes; valores no gestor de palavras-passe):
#        rc-gestao:   app_clientes_url_sync, app_clientes_cron_secret, sb_secret_key,
#                     rc_app_base_url, rc_cron_secret (se já tiverem sido criados)
#        rc-clientes: gestao_aviso_url, gestao_aviso_segredo
#   2. Voltar a publicar as Edge Functions (notificar; tarefas-rc se existir) e os seus segredos.
#   3. Os ficheiros do Storage não estão nesta cópia (hoje os buckets estão vazios).
set -euo pipefail
COPIA="${1:?ficheiro .tar.gz.age}"; CHAVE="${2:?chave privada age}"; DESTINO="${3:?DB URL do projeto novo}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
age -d -i "$CHAVE" "$COPIA" | tar -C "$TMP" -xzf -
d="$(find "$TMP" -mindepth 1 -maxdepth 1 -type d | head -1)"
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file "$d/roles.sql" --file "$d/schema.sql" \
  --command 'SET session_replication_role = replica' \
  --file "$d/data.sql" --dbname "$DESTINO"
echo "Restaurado a partir de $(basename "$COPIA"). Ver passos manuais no topo deste ficheiro."
