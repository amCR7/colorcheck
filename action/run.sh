#!/usr/bin/env bash
# Ejecuta colorcheck dentro de la imagen oficial de Playwright (versión fijada en docker/Dockerfile).
# Variables: INPUT_STORYBOOK_URL, INPUT_TOKENS, INPUT_CONFIG, INPUT_MODE, INPUT_OUT_DIR, ACTION_PATH,
#            GITHUB_WORKSPACE, GITHUB_OUTPUT (opcional), RUNNER_TEMP (opcional).
set -uo pipefail

out() { [ -n "${GITHUB_OUTPUT:-}" ] && echo "$1=$2" >> "$GITHUB_OUTPUT"; return 0; }
fail() { echo "::error::$1"; out exit-code 2; exit 0; }

: "${ACTION_PATH:?}" "${GITHUB_WORKSPACE:?}" "${INPUT_CONFIG:?}"
OUT_DIR="${INPUT_OUT_DIR:-colorcheck-report}"
case "$OUT_DIR" in /*|*..*) fail "out-dir debe ser una ruta relativa dentro del workspace." ;; esac
[ -f "$GITHUB_WORKSPACE/$INPUT_CONFIG" ] || fail "No existe la config: $INPUT_CONFIG"
if [ -n "${INPUT_TOKENS:-}" ] && [ -n "${INPUT_STORYBOOK_URL:-}" ]; then
  fail "Indica storybook-url o tokens, no ambos."
fi
if [ -z "${INPUT_TOKENS:-}" ] && [ -z "${INPUT_STORYBOOK_URL:-}" ]; then
  fail "Falta storybook-url (o tokens)."
fi

TAG="$(grep -oP 'playwright:\Kv[0-9.]+-noble' "$ACTION_PATH/docker/Dockerfile")" || fail "No se encontró la versión de Playwright en docker/Dockerfile."
PNPM="$(node -e "console.log(require('$ACTION_PATH/package.json').packageManager.replace('pnpm@','').split('+')[0])")"

# Copia de la herramienta fuera del workspace, sin artefactos locales.
TOOL="$(mktemp -d "${RUNNER_TEMP:-/tmp}/colorcheck-tool.XXXXXX")"
tar -C "$ACTION_PATH" --exclude=node_modules --exclude=dist --exclude=.out --exclude=.git \
  --exclude=corpus --exclude=fixtures --exclude=tests --exclude=colorcheck-report -cf - . | tar -C "$TOOL" -xf -

if [ -n "${INPUT_TOKENS:-}" ]; then
  ARGS=(tokens --tokens "/workspace/$INPUT_TOKENS")
else
  ARGS=(run --storybook "$INPUT_STORYBOOK_URL")
fi
ARGS+=(--config "/workspace/$INPUT_CONFIG" --out "/workspace/$OUT_DIR")
[ -n "${INPUT_MODE:-}" ] && ARGS+=(--mode "$INPUT_MODE")

mkdir -p "$GITHUB_WORKSPACE/$OUT_DIR"
docker run --rm --ipc=host --network=host --user "$(id -u):$(id -g)" \
  -e HOME=/tmp -e CI=1 -e PNPM_VERSION="$PNPM" \
  -v "$TOOL":/tool -v "$GITHUB_WORKSPACE":/workspace -w /tool \
  "mcr.microsoft.com/playwright:${TAG}" \
  bash -c '
    set -e
    npm install --silent --no-audit --no-fund --prefix /tmp/pnpm "pnpm@$PNPM_VERSION"
    export PATH=/tmp/pnpm/node_modules/.bin:$PATH
    pnpm install --frozen-lockfile --silent
    pnpm build >/dev/null
    exec node dist/cli/main.js "$@"
  ' colorcheck "${ARGS[@]}"
CODE=$?
rm -rf "$TOOL"

out exit-code "$CODE"
out report-dir "$OUT_DIR"
exit 0
