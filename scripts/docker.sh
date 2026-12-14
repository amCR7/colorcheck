#!/usr/bin/env bash
# Ejecuta un comando dentro de la imagen oficial de Playwright, con la versión fijada en
# docker/Dockerfile (debe coincidir con package.json: pnpm check:playwright-version).
set -euo pipefail
cd "$(dirname "$0")/.."
TAG="$(grep -oP 'playwright:\Kv[0-9.]+-noble' docker/Dockerfile)"
exec docker run --rm --ipc=host --network=host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp -e CI=1 \
  -v "$PWD":/work -w /work \
  "mcr.microsoft.com/playwright:${TAG}" "$@"
