#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/scripts/lead-magnets/q1-2027-compliance-calendar.html"
OUT="$ROOT/assets/downloads/Instant-Professionals-Q1-2027-Compliance-Calendar.pdf"
TMP="$(mktemp --suffix=.pdf)"
cleanup() { rm -f "$TMP"; }
trap cleanup EXIT

SRC="$SRC" OUT_PDF="$TMP" ROOT="$ROOT" node --input-type=module <<'JS'
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(process.env.ROOT + '/scripts/live-checks/package.json');
const { chromium } = require('@playwright/test');

const src = pathToFileURL(process.env.SRC).href;
const out = process.env.OUT_PDF;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(src, { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: out,
    printBackground: true,
    preferCSSPageSize: true,
    format: 'A4',
  });
} finally {
  await browser.close();
}
JS

if [[ ! -s "$TMP" ]]; then
  echo "PDF render failed and produced no new file." >&2
  exit 1
fi

pdfinfo "$TMP"
pages="$(pdfinfo "$TMP" | awk '/^Pages:/ { print $2 }')"
if [[ "$pages" != "4" ]]; then
  echo "Expected a 4-page Q1 2027 calendar, got ${pages:-unknown}." >&2
  exit 1
fi

mv "$TMP" "$OUT"
trap - EXIT
