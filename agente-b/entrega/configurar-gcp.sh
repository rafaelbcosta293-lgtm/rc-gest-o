#!/usr/bin/env bash
# Configuração ÚNICA do Google Cloud para RC Gestão + RC Clientes (PROPOSTA — não foi executada).
# Corre-se no Cloud Shell (consola Google Cloud > ícone ">_"), já autenticado com a conta do dono.
# Antes: criar conta de faturação (cartão) em console.cloud.google.com/billing.
set -euo pipefail

PROJETO=rc-apps-$RANDOM            # id do projeto (único no mundo)
REGIAO=europe-west1                # Bélgica: preço "Tier 1" + mapeamento de domínio disponível
REPO_GH=rafaelbcosta293-lgtm/rc-gest-o
FATURACAO=$(gcloud billing accounts list --format='value(name)' --limit=1)

gcloud projects create "$PROJETO" --name="RC apps"
gcloud billing projects link "$PROJETO" --billing-account="$FATURACAO"
gcloud config set project "$PROJETO"
gcloud services enable run.googleapis.com artifactregistry.googleapis.com iamcredentials.googleapis.com

# Registo de imagens com limpeza automática (só ficam as 2 últimas de cada app → < 0,5 GB grátis)
gcloud artifacts repositories create apps --repository-format=docker --location="$REGIAO"
cat > /tmp/limpeza.json <<'JSON'
[
  {"name":"manter-2-ultimas","action":{"type":"Keep"},"mostRecentVersions":{"keepCount":2}},
  {"name":"apagar-resto","action":{"type":"Delete"},"condition":{"tagState":"any"}}
]
JSON
gcloud artifacts repositories set-cleanup-policies apps --location="$REGIAO" --policy=/tmp/limpeza.json --no-dry-run

# Conta de serviço que o GitHub usa para publicar (sem chaves guardadas no GitHub)
gcloud iam service-accounts create github-deploy --display-name="GitHub deploy"
SA=github-deploy@$PROJETO.iam.gserviceaccount.com
for papel in roles/run.admin roles/artifactregistry.writer roles/iam.serviceAccountUser; do
  gcloud projects add-iam-policy-binding "$PROJETO" --member="serviceAccount:$SA" --role="$papel" --condition=None >/dev/null
done
NUM=$(gcloud projects describe "$PROJETO" --format='value(projectNumber)')
gcloud iam workload-identity-pools create github --location=global
gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
  --attribute-condition="assertion.repository=='$REPO_GH'"
gcloud iam service-accounts add-iam-policy-binding "$SA" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUM/locations/global/workloadIdentityPools/github/attribute.repository/$REPO_GH"

echo
echo "== Pôr no GitHub (Settings > Secrets and variables > Actions > Variables):"
echo "GCP_PROJECT_ID=$PROJETO"
echo "GCP_REGION=$REGIAO"
echo "GCP_WIF_PROVIDER=projects/$NUM/locations/global/workloadIdentityPools/github/providers/github"
echo "GCP_DEPLOY_SA=$SA"
echo
echo "== Depois do 1.º deploy (passos de consola, sem código):"
echo " 1) Cloud Run > rc-gestao / rc-clientes > Editar > Variáveis: colar os segredos (só nomes no README)."
echo " 2) Domínios: Cloud Run > Gerir domínios personalizados > Adicionar (região $REGIAO) e criar no DNS"
echo "    os registos indicados; o HTTPS é emitido sozinho (pode levar até ~24 h; a confirmar)."
echo "    ex.: gcloud beta run domain-mappings create --service rc-gestao --domain gestao.EXEMPLO.pt --region $REGIAO"
echo " 3) Faturação > Orçamentos: orçamento de 1 € com alertas a 50/90/100 % e, se disponível,"
echo "    'limite de gastos' (spend cap) para o Cloud Run deste projeto (pausa o serviço se rebentar)."
