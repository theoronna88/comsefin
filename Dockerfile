# syntax=docker/dockerfile:1

# Imagem para a aplicação Comsefaz-FIN (Next.js 14 standalone + Prisma).
# Base: node:20-slim (Debian Bookworm, glibc, OpenSSL 3.0) — alinhada ao
# binaryTarget do Prisma "linux-arm64-openssl-3.0.x". Buildar em ARM64.

# ---------- deps: instala dependências (inclui devDeps, usadas no build) ----------
FROM node:20-slim AS deps
WORKDIR /app
# openssl/ca-certificates são exigidos pelos engines do Prisma
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# ---------- builder: gera o Prisma Client e faz o build standalone ----------
FROM node:20-slim AS builder
WORKDIR /app
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholder de DATABASE_URL apenas para o build não falhar ao avaliar módulos
# que instanciam o Prisma Client. O valor REAL é injetado em runtime pelo compose.
# (NEXTAUTH_SECRET não é necessário no build — só em runtime.)
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
ENV NEXT_TELEMETRY_DISABLED=1
# npm run build = prisma generate && next build (gera .next/standalone)
RUN npm run build

# ---------- runner: imagem final mínima ----------
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Saída standalone do Next (server.js mínimo + node_modules traced)
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Prisma de RUNTIME do app (consultas ao banco):
# - schema + migrations
# - client gerado + query engine ARM64 (.prisma) e wrapper @prisma/client
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

# Prisma CLI (com TODAS as deps, incl. effect + schema-engine ARM) para o
# `migrate deploy` no entrypoint. Instalação global = closure de deps correto.
RUN npm install -g prisma@6.14.0

COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh \
    && chown -R node:node /app

USER node
EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
