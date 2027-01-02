#!/usr/bin/env python3
"""Set Title/Subject/Keywords on gated service checklist PDFs. Does not change filenames."""
from __future__ import annotations

import json
from pathlib import Path

from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).with_name("service-checklists-data.json")


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    for service in data["services"]:
        pdf = ROOT / "assets/downloads" / f"Instant-Professionals-{service['slug']}-Checklist.pdf"
        reader = PdfReader(str(pdf))
        writer = PdfWriter()
        writer.append(reader)
        writer.add_metadata({
            "/Title": f"{service['shortName']} Document Checklist | Instant Professionals",
            "/Author": "Instant Professionals",
            "/Subject": (
                f"Documents and details required from the client for {service['shortName']}. "
                "Printable checklist; official portals prevail."
            ),
            "/Keywords": (
                f"{service['shortName']} checklist, documents required for {service['shortName']}, "
                "client document checklist"
            ),
            "/Creator": "Instant Professionals",
        })
        tmp = pdf.with_suffix(".pdf.tmp")
        with tmp.open("wb") as handle:
            writer.write(handle)
        tmp.replace(pdf)
        print(pdf.name)


if __name__ == "__main__":
    main()
