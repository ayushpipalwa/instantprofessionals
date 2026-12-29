#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/scripts/lead-magnets/company-llp-registration-questionnaire.html"
OUT="$ROOT/assets/downloads/Instant-Professionals-Company-LLP-Registration-Questionnaire.pdf"
TMP="$(mktemp --suffix=.pdf)"
cleanup() { rm -f "$TMP"; }
trap cleanup EXIT

# Headless Chrome can hang after writing the PDF, so a timeout is expected.
# Validate the newly rendered file, never a previously committed download.
set +e
timeout 25 google-chrome --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$TMP" "file://$SRC"
status=$?
set -e

if [[ ! -s "$TMP" ]]; then
  echo "PDF render failed (exit $status) and produced no new file." >&2
  exit 1
fi

pdfinfo "$TMP"
pages="$(pdfinfo "$TMP" | awk '/^Pages:/ { print $2 }')"
if [[ "$pages" != "4" ]]; then
  echo "Expected a 4-page questionnaire, got ${pages:-unknown}." >&2
  exit 1
fi

mv "$TMP" "$OUT"
trap - EXIT
