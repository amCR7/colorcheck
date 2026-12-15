#!/usr/bin/env bash
# Publica summary.md como comentario único de la PR (se actualiza en cada ejecución).
# Variables: INPUT_OUT_DIR, GITHUB_WORKSPACE, GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GH_TOKEN.
# Si no hay permisos (PR desde un fork) avisa y termina sin error.
set -uo pipefail

MARKER='<!-- colorcheck-report -->'
MAX=60000
OUT_DIR="${INPUT_OUT_DIR:-colorcheck-report}"
SUMMARY="$GITHUB_WORKSPACE/$OUT_DIR/summary.md"

[ -f "$SUMMARY" ] || { echo "::warning::No hay $OUT_DIR/summary.md; no se comenta."; exit 0; }
[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$SUMMARY" >> "$GITHUB_STEP_SUMMARY"

PR="$(jq -r '.pull_request.number // empty' "$GITHUB_EVENT_PATH")"
[ -n "$PR" ] || { echo "No es una pull request; no se comenta."; exit 0; }

BODY="$MARKER"$'\n'"$(head -c "$MAX" "$SUMMARY")"
if [ "$(wc -c < "$SUMMARY")" -gt "$MAX" ]; then
  BODY+=$'\n\n'"_Resumen recortado. El informe completo (report.html) está en los artefactos del job._"
fi
if [ -n "${GITHUB_SERVER_URL:-}" ] && [ -n "${GITHUB_RUN_ID:-}" ]; then
  BODY+=$'\n\n'"[Ejecución]($GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID)"
fi

API="repos/$GITHUB_REPOSITORY/issues"
ID="$(gh api --paginate "$API/$PR/comments" --jq ".[] | select(.body | startswith(\"$MARKER\")) | .id" 2>/dev/null | head -n1)"
if [ -n "$ID" ]; then
  gh api -X PATCH "$API/comments/$ID" -f body="$BODY" >/dev/null
else
  gh api -X POST "$API/$PR/comments" -f body="$BODY" >/dev/null
fi || echo "::warning::No se pudo comentar en la PR (¿faltan permisos pull-requests: write o es un fork?)."
exit 0
