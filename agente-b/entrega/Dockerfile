# Imagem única para as apps Next.js 16 (RC Gestão, RC Clientes, Fatijardins, site).
# Requer `output: "standalone"` no next.config.ts (ver next-config-standalone.patch).
#
# Construir (a partir da raiz do repositório):
#   RC Gestão:   docker build -f Dockerfile --build-arg APP_DIR=.            -t rc-gestao .
#   RC Clientes: docker build -f Dockerfile --build-arg APP_DIR=app-clientes -t rc-clientes .
#   Fatijardins: docker build -f Dockerfile --build-arg APP_DIR=fatijardins  -t fatijardins .
#
# As variáveis NEXT_PUBLIC_* ficam "gravadas" no código do browser durante o build,
# por isso entram como build-args (são públicas por natureza). Os segredos do servidor
# (SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET, ...) NÃO entram aqui: são definidos uma vez
# no serviço Cloud Run (consola) e lidos só em execução.

ARG NODE_VERSION=22

# ---------- 1) dependências + build ----------
FROM node:${NODE_VERSION}-slim AS build
ARG APP_DIR=.
WORKDIR /src
COPY . .
WORKDIR /src/${APP_DIR}

ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY} \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_TELEMETRY_DISABLED=1

RUN npm ci --no-audit --no-fund && npm run build

# O Next coloca server.js na raiz de .next/standalone, ou numa subpasta quando deteta
# um package-lock.json numa pasta-mãe (caso de app-clientes/). Normaliza para /out
# e junta os ficheiros estáticos que o modo standalone não copia sozinho.
RUN set -eu; \
    SERVER_JS=$(find .next/standalone -maxdepth 2 -name server.js -not -path '*/node_modules/*' | head -n1); \
    SERVER_DIR=$(dirname "$SERVER_JS"); REL=${SERVER_DIR#.next/standalone}; REL=${REL#/}; \
    mkdir -p /out; cp -a .next/standalone/. /out/; \
    mkdir -p "/out/${REL:-.}/.next"; cp -a .next/static "/out/${REL:-.}/.next/static"; \
    if [ -d public ]; then cp -a public "/out/${REL:-.}/public"; fi; \
    echo "${REL:-.}" > /out/.server-dir

# ---------- 2) imagem final (só o necessário para correr) ----------
FROM node:${NODE_VERSION}-slim AS run
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=8080
WORKDIR /app
COPY --from=build --chown=node:node /out/ /app/
USER node
EXPOSE 8080
# O Cloud Run passa PORT (8080 por omissão); server.js usa PORT e HOSTNAME.
CMD ["sh", "-c", "cd \"/app/$(cat /app/.server-dir)\" && exec node server.js"]
