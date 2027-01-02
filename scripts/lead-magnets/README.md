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

Each PDF is a client intake checklist: details to write in, documents to obtain
from the client, and an office-use strip. Do not add process steps, timelines or
fee blocks. Keep each PDF to one full A4 page or two full A4 pages, with under
10% empty space above the footer. Rebuild intake fields with
`python3 scripts/lead-magnets/build-client-intake-data.py` before generating.

## Website cards

After the PDFs exist, add or refresh the matching gated download cards:

```bash
python3 scripts/lead-magnets/inject-checklist-cards.py
```

Do not add cards to `noindex` redirect stubs or to pages that already have a
dedicated PDF (`gst-registration.html`, `company-annual-filing.html`,
`private-limited-company-registration.html`, `llp-registration.html`,
`opc-registration.html`, `company-registration-noida.html`).

## Search visibility

Crawlable HTML summaries and the hub at `guides/document-checklists.html` are
applied with:

```bash
python3 scripts/lead-magnets/apply-checklist-seo.py
python3 scripts/lead-magnets/set-checklist-pdf-metadata.py
```

Keep PDF downloads gated. Do not add public checklist PDF links on the hub.
