#!/usr/bin/env python3
"""Insert gated PDF download cards on canonical service pages listed in the data file."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).with_name("service-checklists-data.json")
ENDPOINT = "https://script.google.com/macros/s/AKfycbz4w4cEHShwikt7X_1cC5vA0dWllEUhcS7uG3T1Qmal4ReE47myRe9BpbK_2Q5lDPg/exec"
GUIDES_CSS = '<link rel="stylesheet" href="assets/css/guides.css?v=20261228-checklists">'
LEAD_JS = '<script src="assets/js/compliance-calendar-lead.js?v=20261228-checklists" defer></script>'
STYLE_NEEDLES = (
    '<link rel="stylesheet" href="assets/css/service-page-v3.css?v=20260820-mobile-1">',
    '<link rel="stylesheet" href="assets/css/service-page-v3.css">',
    '<link rel="stylesheet" href="assets/css/original-site.css?v=20260820-mobile-1">',
    '<link href="assets/css/style.css" rel="stylesheet" />',
)
SKIP_PAGES = {
    "gst-registration.html",
    "company-annual-filing.html",
    "private-limited-company-registration.html",
    "llp-registration.html",
    "opc-registration.html",
    "company-registration-noida.html",
}


def pdf_name(service: dict) -> str:
    return f"Instant-Professionals-{service['slug']}-Checklist.pdf"


def card_html(service: dict) -> str:
    prefix = service["idPrefix"]
    pdf = pdf_name(service)
    path = f"assets/downloads/{pdf}"
    return f'''    <aside class="ip-lead-magnet" id="{prefix}-download">
      <span class="ip-eyebrow">FREE DOWNLOAD</span>
      <h2>{service["cardTitle"]}</h2>
      <p>{service["cardBlurb"]}</p>
      <form class="ip-lead-magnet-form" data-sheet-endpoint="{ENDPOINT}" data-service="{service["shortName"]} Checklist PDF" data-pdf-path="{path}" data-pdf-name="{pdf}" novalidate>
        <div class="ip-honeypot" aria-hidden="true"><label for="{prefix}-website">Leave this field blank</label><input id="{prefix}-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>
        <div><label for="{prefix}-name">Name</label><input id="{prefix}-name" name="name" type="text" autocomplete="name" required></div>
        <div><label for="{prefix}-phone">WhatsApp / mobile</label><input id="{prefix}-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel"></div>
        <div><label for="{prefix}-email">Email</label><input id="{prefix}-email" name="email" type="email" autocomplete="email"></div>
        <p>Provide a WhatsApp/mobile number or an email address.</p>
        <label class="ip-consent"><input name="consent" type="checkbox" required> <span>I agree to be contacted about this download and have read the <a href="privacy-policy.html">Privacy Policy</a>.</span></label>
        <button class="ip-primary-button" type="submit">{service["buttonLabel"]}</button>
        <p class="ip-form-status" role="status" aria-live="polite"></p>
      </form>
      <div class="ip-calendar-unlock" data-calendar-unlock hidden>
        <p>Your download should start automatically. If it does not, use this link.</p>
        <p><a data-calendar-download href="{path}" download="{pdf}">{service["downloadLabel"]}</a></p>
      </div>
    </aside>'''


def ensure_assets(html: str) -> str:
    if "guides.css" not in html:
        replaced = False
        for needle in STYLE_NEEDLES:
            if needle in html:
                html = html.replace(needle, needle + GUIDES_CSS, 1)
                replaced = True
                break
        if not replaced:
            raise SystemExit("Could not find service-page stylesheet to attach guides.css")
    if "compliance-calendar-lead.js" not in html:
        html = html.replace("</body>", LEAD_JS + "\n</body>", 1)
    return html


def insert_card(html: str, card: str, page: str) -> str:
    if 'class="ip-lead-magnet"' in html and "-checklist-download" in html:
        return html

    markers = [
        "DOCUMENT CHECKLIST",
        'id="consultation-checklist"',
        'id="service-preparation"',
        "PREPARATION",
        'id="documents"',
        "Documents and details checklist",
        "Documents and information to prepare",
        'id="search-checklist"',
        'id="prepare"',
        'id="inputs"',
        'id="report-preparation"',
        'id="preparation"',
        'id="use-template"',
        'id="products"',
    ]
    start = -1
    for marker in markers:
        start = html.find(marker)
        if start != -1:
            break
    if start == -1:
        raise SystemExit(f"{page}: could not find a documents/preparation section")

    section_end = html.find("</section>", start)
    if section_end == -1:
        raise SystemExit(f"{page}: documents section is not closed")
    close = html.rfind("</div>", start, section_end)
    if close == -1:
        # Guide pages keep the documents list in a section without an inner container.
        return html[:section_end] + "\n" + card + "\n" + html[section_end:]
    return html[:close] + "\n" + card + "\n  " + html[close:]


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    updated = []
    for service in data["services"]:
        page = service["page"]
        if page in SKIP_PAGES:
            raise SystemExit(f"Refusing to modify reserved page {page}")
        path = ROOT / page
        html = path.read_text(encoding="utf-8")
        if 'content="noindex' in html or "http-equiv=\"refresh\"" in html:
            raise SystemExit(f"Refusing to modify redirect/noindex page {page}")
        pdf = ROOT / "assets/downloads" / pdf_name(service)
        if not pdf.exists():
            raise SystemExit(f"Missing PDF for {page}: {pdf.name}")
        next_html = ensure_assets(html)
        next_html = insert_card(next_html, card_html(service), page)
        if next_html != html:
            path.write_text(next_html, encoding="utf-8")
            updated.append(page)
        else:
            print(f"unchanged {page}")
    print(f"updated {len(updated)} pages")
    for page in updated:
        print(page)


if __name__ == "__main__":
    main()
