# Service checklist lead magnets

Reusable generator for dedicated, gated PDF checklists.

## Generate PDFs

```bash
npm install --prefix scripts/live-checks --ignore-scripts --omit=optional --package-lock=false
cd scripts/live-checks && npx playwright install chromium
node scripts/lead-magnets/generate-service-checklists.mjs
```

Each service in `service-checklists-data.json` becomes
`assets/downloads/Instant-Professionals-<Slug>-Checklist.pdf`.

Batches 2 and 3 append new objects to the `services` array and re-run the
generator. Keep each PDF to two A4 pages. Publish a starting fee only when that
fee already appears on the canonical service page. If a page publishes no
starting fee, leave `fee.starting` empty so the PDF uses “Scope-based quote
confirmed upfront”.

## Website cards

After the PDFs exist, add or refresh the matching gated download cards:

```bash
python3 scripts/lead-magnets/inject-checklist-cards.py
```

Do not add cards to `noindex` redirect stubs or to pages that already have a
dedicated PDF (`gst-registration.html`, `company-annual-filing.html`,
`private-limited-company-registration.html`, `llp-registration.html`,
`opc-registration.html`, `company-registration-noida.html`).
