#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/scripts/lead-magnets/company-llp-registration-questionnaire.html"
OUT="$ROOT/assets/downloads/Instant-Professionals-Company-LLP-Registration-Questionnaire.pdf"
timeout 25 google-chrome --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$OUT" "file://$SRC" || test -s "$OUT"
pdfinfo "$OUT"
