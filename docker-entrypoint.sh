#!/bin/sh
set -e

echo "[entrypoint] Aplicando migrations do banco (prisma migrate deploy)..."
prisma migrate deploy

echo "[entrypoint] Iniciando o servidor Next.js (standalone)..."
exec node server.js
