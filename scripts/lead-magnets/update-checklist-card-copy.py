#!/usr/bin/env python3
"""Refresh gated checklist card copy without changing form IDs, endpoints or events."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).with_name("service-checklists-data.json")
BLURB = (
    "Client document checklist: documents &amp; details we need from you. "
    "Enter your name and a WhatsApp/mobile number or email, then confirm consent. "
    "The PDF unlocks immediately."
)
GUIDES_BLURB = (
    "Client document checklist: documents &amp; details we need from you. "
    "Enter your name and a WhatsApp/mobile number or email, then confirm consent. "
    "The PDF unlocks immediately."
)


def replace_card_blurb(html: str, download_id: str, blurb: str) -> str:
    pattern = (
        rf'(<aside class="ip-lead-magnet" id="{re.escape(download_id)}">\s*'
        rf'<span class="ip-eyebrow">FREE DOWNLOAD</span>\s*'
        rf"<h2>.*?</h2>\s*<p>)(.*?)(</p>)"
    )
    next_html, count = re.subn(pattern, rf"\1{blurb}\3", html, count=1, flags=re.S)
    if count != 1:
        raise SystemExit(f"Could not update card copy for {download_id}")
    return next_html


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    updated = []
    for service in data["services"]:
        page = ROOT / service["page"]
        html = page.read_text(encoding="utf-8")
        download_id = f"{service['idPrefix']}-download"
        if download_id not in html:
            # GST and ROC use dedicated ids already present on the page.
            if service["slug"] == "All-India-GST-Registration":
                download_id = "gst-registration-checklist-download"
            elif service["slug"] == "ROC-Annual-Filing":
                download_id = "roc-annual-filing-checklist-download"
        next_html = replace_card_blurb(html, download_id, BLURB)
        if next_html != html:
            page.write_text(next_html, encoding="utf-8")
            updated.append(service["page"])

    guides = ROOT / "guides/index.html"
    html = guides.read_text(encoding="utf-8")
    html = replace_card_blurb(html, "gst-registration-checklist-download", GUIDES_BLURB)
    html = replace_card_blurb(html, "roc-annual-filing-checklist-download", GUIDES_BLURB)
    html = html.replace(
        "Each link opens the canonical service or resource page, where the gated two-page PDF can be unlocked. Official portals and the live service page prevail over a checklist.",
        "Each link opens the matching service page, where the gated client document checklist can be unlocked. Client document checklist: documents &amp; details we need from you. Official portals and the live service page prevail over a checklist.",
    )
    html = html.replace(
        "<h2>Printable checklists on the matching service pages</h2>",
        "<h2>Client document checklists on the matching service pages</h2>",
    )
    guides.write_text(html, encoding="utf-8")
    print(f"updated {len(updated)} service pages and guides/index.html")


if __name__ == "__main__":
    main()
