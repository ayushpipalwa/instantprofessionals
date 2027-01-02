#!/usr/bin/env python3
"""Add crawlable checklist summaries, a document-checklist hub, and related SEO signals.

Keeps gated PDF cards, form IDs, endpoints and filenames unchanged.
Does not add direct PDF download links.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).with_name("service-checklists-data.json")
HUB = "guides/document-checklists.html"
CSS_LINK = '<link rel="stylesheet" href="assets/css/document-checklists.css?v=20270102-checklists">'
CSS_LINK_GUIDES = '<link rel="stylesheet" href="../assets/css/document-checklists.css?v=20270102-checklists">'
TODAY = "2027-01-02"

CATEGORIES = [
    ("registrations", "Registrations and first filings", [
        "gst-registration.html", "fssai-registration.html", "udyam-registration.html",
        "iec-registration.html", "iec-modification.html", "epf-registration.html",
        "esic-registration.html", "digital-signature-certificate.html", "pan-application.html",
        "tan-application.html", "private-limited-company-registration.html",
        "llp-registration.html", "opc-registration.html", "company-registration-noida.html",
    ]),
    ("returns", "Tax, GST and annual returns", [
        "income-tax-return-filing.html", "gst-returns.html", "gst-lut.html",
        "gst-registration-amendment.html", "gst-cancellation.html", "tds-returns.html",
        "tds-return-revision.html", "pf-returns.html", "esi-returns.html",
        "company-annual-filing.html", "llp-annual-filing.html", "opc-annual-filing.html",
    ]),
    ("mca", "Company, LLP and DIN changes", [
        "add-a-director.html", "director-resignation-removal.html", "change-registered-office.html",
        "company-name-change.html", "llp-name-change.html", "llp-name-change-procedure.html",
        "moa-aoa-amendment.html", "moa-aoa-printing.html", "increase-authorised-capital.html",
        "share-transfer-transmission.html", "change-llp-agreement.html", "add-remove-llp-partner.html",
        "din-application.html", "din-application-documents-process.html", "change-din-particulars.html",
        "dir-3-kyc.html", "din-surrender.html", "appointment-of-auditor.html",
        "commencement-of-business.html", "mca-name-reservation-search-approval.html",
        "company-strike-off.html", "llp-strike-off.html", "dissolution-of-firm.html",
    ]),
    ("ipr", "Trademark, copyright and patent", [
        "trademark-registration.html", "trademark-objection-reply.html", "trademark-opposition.html",
        "trademark-renewal.html", "trademark-assignment.html", "trademark-rectification.html",
        "trademark-watch-service.html", "trademark-watch-service-cost.html",
        "trademark-withdrawal.html", "international-trademark-registration.html",
        "copyright-application.html", "patent-registration.html",
    ]),
    ("finance", "Finance, advisory and records", [
        "accounting-bookkeeping.html", "virtual-cfo.html", "cma-project-report.html",
        "online-ca-services.html", "roc-search-report.html", "roc-search-report-fees-format.html",
        "compliance-handover-checklist.html",
    ]),
    ("notices", "Tax notices and NRI withholding", [
        "tax-notice-response.html", "nri-property-sale-lower-tds.html",
    ]),
    ("growth", "Design, marketing and automation briefs", [
        "logo-design.html", "digital-marketing.html", "ai-business-automation.html",
    ]),
]

REGISTRATION_EXTRAS = {
    "private-limited-company-registration.html": {
        "shortName": "Private Limited Company Registration",
        "idPrefix": "pvt-checklist",
        "documents": [
            "PAN, photograph and address proof of every subscriber and director",
            "Proposed names, main objects, authorised and paid-up capital, and shareholding",
            "Digital signature certificates for the subscribers and directors",
            "Registered-office proof and a recent utility bill",
            "Director consent (DIR-2) and the subscribers’ declaration (INC-9)",
        ],
        "details": [
            "Proposed company names",
            "Authorised and paid-up capital",
            "Subscriber and director particulars",
            "Registered-office address",
        ],
    },
    "llp-registration.html": {
        "shortName": "LLP Registration",
        "idPrefix": "llp-reg-checklist",
        "documents": [
            "PAN, photograph and address proof of each partner and designated partner",
            "Proposed LLP names, activity, contribution and profit-sharing ratio",
            "DSC for the partners who will sign",
            "Registered-office proof and a recent utility bill",
            "Agreed commercial terms for the LLP agreement",
        ],
        "details": [
            "Proposed LLP names",
            "Partner and designated-partner particulars",
            "Contribution and profit-sharing ratio",
            "Registered-office address",
        ],
    },
    "opc-registration.html": {
        "shortName": "OPC Registration",
        "idPrefix": "opc-reg-checklist",
        "documents": [
            "PAN, photograph and address proof of the member and of the nominee",
            "Nominee consent in INC-3",
            "DSC of the member and of any other first director",
            "Registered-office proof and a recent utility bill",
            "Proposed name, objects, capital and subscriber details",
        ],
        "details": [
            "Proposed OPC name",
            "Member and nominee particulars",
            "Capital",
            "Registered-office address",
        ],
    },
    "company-registration-noida.html": {
        "shortName": "Company Registration in Noida",
        "idPrefix": "noida-checklist",
        "documents": [
            "Identity and address proof of the promoters",
            "Proposed names and the chosen structure: Private Limited Company, LLP or OPC",
            "Registered-office proof for the Noida or Greater Noida West premises",
            "Digital signature certificates for the proposed signatories",
        ],
        "details": [
            "Chosen structure",
            "Proposed names",
            "Promoter particulars",
            "Registered-office locality",
        ],
    },
}

FEATURED = [
    "gst-registration.html",
    "private-limited-company-registration.html",
    "llp-registration.html",
    "opc-registration.html",
    "fssai-registration.html",
    "udyam-registration.html",
    "iec-registration.html",
    "trademark-registration.html",
    "income-tax-return-filing.html",
    "company-annual-filing.html",
]


def esc(value: str) -> str:
    return html.escape(value, quote=False)


def unique(items: list[str]) -> list[str]:
    seen = set()
    out = []
    for item in items:
        key = re.sub(r"\s+", " ", item).strip()
        if not key or key.lower() in seen:
            continue
        seen.add(key.lower())
        out.append(key)
    return out


def documents_from_service(service: dict) -> list[str]:
    groups = service.get("documentGroups") or []
    docs = []
    if groups:
        index = 0
        while len(unique(docs)) < 12:
            added = False
            for group in groups:
                rows = group.get("rows") or []
                if index < len(rows):
                    docs.append(rows[index].get("document") or "")
                    added = True
            if not added:
                break
            index += 1
    if not docs:
        docs = list(service.get("documents") or [])
    return unique(docs)


def details_from_service(service: dict) -> list[str]:
    labels = []
    for field in service.get("clientDetails") or []:
        labels.append(field["label"] if isinstance(field, dict) else str(field))
    return unique(labels)


def summary_block(prefix: str, short_name: str, documents: list[str], details: list[str], hub_href: str, records_only: bool = False) -> str:
    heading = f"{short_name} document checklist"
    lead = (
        f"Information and records required for {short_name}."
        if records_only
        else f"Documents required for {short_name}."
    )
    doc_items = "".join(f"<li>{esc(item)}</li>" for item in documents[:10])
    detail_text = "; ".join(details[:6])
    extra = ""
    if detail_text:
        extra = f"<p>Details to share with the checklist: {esc(detail_text)}.</p>"
    note = (
        "This HTML summary lists the main client papers and details. Additional items can apply to the facts. Official portals and applicable law prevail."
        if not records_only
        else "Udyam registration on the official portal is paperless. These records help check that the self-declared information is accurate. Official portal instructions prevail."
    )
    pdf_note = "The printable client document checklist PDF stays behind the name and WhatsApp or email form on this page."
    return (
        f'<div class="ip-doc-checklist" id="{esc(prefix)}-document-checklist">'
        f"<h3>{esc(heading)}</h3>"
        f"<p>{esc(lead)} Use this list to gather the papers and particulars before you unlock the printable PDF.</p>"
        f"<ul>{doc_items}</ul>"
        f"{extra}"
        f"<p>{esc(note)} {esc(pdf_note)}</p>"
        f'<p><a href="{esc(hub_href)}">Browse all compliance document checklists</a></p>'
        f"</div>"
    )


def faq_block(short_name: str, documents: list[str], records_only: bool = False) -> tuple[str, str]:
    question = (
        f"What information is required for {short_name}?"
        if records_only
        else f"What documents are required for {short_name}?"
    )
    listed = "; ".join(documents[:6])
    answer = (
        f"Prepare {listed}. Additional items can apply after a facts review. "
        "This page lists the client checklist. Where a printable PDF is offered, it unlocks after the name and contact form."
    )
    visible = f"<details><summary>{esc(question)}</summary><p>{esc(answer)}</p></details>"
    return question, visible


def ensure_css(page_html: str, guides: bool = False) -> str:
    needle = CSS_LINK_GUIDES if guides else CSS_LINK
    if "document-checklists.css" in page_html:
        return page_html
    for marker in (
        'href="assets/css/guides.css',
        'href="../assets/css/guides.css',
        'href="assets/css/service-page-v3.css',
        'href="../assets/css/service-page-v3.css',
    ):
        idx = page_html.find(marker)
        if idx == -1:
            continue
        end = page_html.find(">", idx)
        return page_html[: end + 1] + needle + page_html[end + 1 :]
    return page_html.replace("</head>", needle + "\n</head>", 1)


def update_description(page_html: str, short_name: str) -> str:
    match = re.search(r'<meta name="description" content="([^"]*)"', page_html)
    if not match:
        return page_html
    old = match.group(1)
    if "checklist" in old.lower():
        return page_html
    addition = f" See the {short_name} document checklist."
    new = old.rstrip()
    if not new.endswith("."):
        new += "."
    new += addition
    page_html = page_html.replace(
        f'<meta name="description" content="{old}"',
        f'<meta name="description" content="{new}"',
        1,
    )
    page_html = page_html.replace(
        f'<meta property="og:description" content="{old}"',
        f'<meta property="og:description" content="{new}"',
    )
    page_html = page_html.replace(
        f'<meta name="twitter:description" content="{old}"',
        f'<meta name="twitter:description" content="{new}"',
    )
    return page_html


def update_document_heading(page_html: str, short_name: str) -> str:
    changed = False

    def repl(match: re.Match[str]) -> str:
        nonlocal changed
        if changed:
            return match.group(0)
        text = re.sub(r"<[^>]+>", "", match.group(1))
        if re.search(r"checklist", text, re.I):
            return match.group(0)
        if re.search(r"document|record|prepar|information|papers", text, re.I):
            changed = True
            return f"<h2>{esc(short_name)} document checklist: {esc(text)}</h2>"
        return match.group(0)

    return re.sub(r"<h2>(.*?)</h2>", repl, page_html)


def insert_summary(page_html: str, block: str, prefix: str) -> str:
    marker = f'id="{prefix}-document-checklist"'
    if marker in page_html:
        return page_html
    aside = page_html.find('<aside class="ip-lead-magnet"')
    if aside != -1:
        return page_html[:aside] + block + "\n    " + page_html[aside:]
    docs = re.search(r'<h2[^>]*>Documents required</h2>.*?</ul>', page_html, re.S)
    if docs:
        return page_html[: docs.end()] + "\n" + block + page_html[docs.end() :]
    return page_html


def insert_faq(page_html: str, visible: str, question: str) -> str:
    if f"<summary>{question}</summary>" in page_html or f"<summary>{esc(question)}</summary>" in page_html:
        return page_html
    idx = page_html.find('<div class="ip-faq">')
    if idx == -1:
        return page_html
    close = page_html.find("</div>", idx)
    if close == -1:
        return page_html
    return page_html[:close] + visible + page_html[close:]


def add_footer_link(page_html: str, href: str) -> str:
    if "Document checklists" in page_html:
        return page_html
    for old in (
        '<li><a href="guides/">Guides</a></li>',
        '<li><a href="./">Guides</a></li>',
        '<li><a href="../guides/">Guides</a></li>',
    ):
        if old in page_html:
            return page_html.replace(old, old + f'\n          <li><a href="{href}">Document checklists</a></li>', 1)
    return page_html


def patch_service_page(path: Path, short_name: str, prefix: str, documents: list[str], details: list[str], gated_pdf: bool) -> bool:
    original = path.read_text(encoding="utf-8")
    if 'content="noindex' in original or 'http-equiv="refresh"' in original:
        return False
    records_only = path.name == "udyam-registration.html"
    html_out = original
    html_out = ensure_css(html_out)
    html_out = update_description(html_out, short_name)
    block = summary_block(prefix, short_name, documents, details, HUB, records_only=records_only)
    if not gated_pdf:
        block = block.replace(
            "Use this list to gather the papers and particulars before you unlock the printable PDF.",
            "Use this list to gather the papers and particulars for the incorporation intake.",
        ).replace(
            "The printable client document checklist PDF stays behind the name and WhatsApp or email form on this page.",
            "The fillable Company / LLP Registration Questionnaire on this page collects the same intake details.",
        )
    if records_only:
        block = block.replace(
            "Use this list to gather the papers and particulars before you unlock the printable PDF.",
            "Use this list to gather the records and particulars before you unlock the printable PDF.",
        )
    html_out = insert_summary(html_out, block, prefix)
    question, visible = faq_block(short_name, documents, records_only=records_only)
    html_out = insert_faq(html_out, visible, question)
    html_out = add_footer_link(html_out, HUB)
    if html_out != original:
        path.write_text(html_out, encoding="utf-8")
        return True
    return False


def hub_page(entries: list[dict]) -> str:
    by_page = {item["page"]: item for item in entries}
    featured_html = []
    for page in FEATURED:
        item = by_page[page]
        docs = "".join(f"<li>{esc(doc)}</li>" for doc in item["documents"][:6])
        gated = page not in REGISTRATION_EXTRAS
        detail = (
            "Open the service page for the full client list and the gated PDF."
            if gated
            else "Open the service page for the full document list and the fillable questionnaire."
        )
        featured_html.append(
            f'<article class="ip-checklist-feature" id="{esc(item["anchor"])}">'
            f'<h3>{esc(item["shortName"])} checklist</h3>'
            f'<p>Documents required for {esc(item["shortName"])}. {detail}</p>'
            f"<ul>{docs}</ul>"
            f'<p><a href="../{esc(page)}#{esc(item["prefix"])}-document-checklist">Open the {esc(item["shortName"])} document checklist</a></p>'
            f"</article>"
        )

    directory = []
    item_list = []
    position = 1
    for key, label, pages in CATEGORIES:
        links = []
        for page in pages:
            item = by_page[page]
            label_text = item["shortName"] if item["shortName"].lower().endswith("checklist") else f'{item["shortName"]} checklist'
            links.append(
                f'<a href="../{esc(page)}#{esc(item["prefix"])}-document-checklist">{esc(label_text)}<span>Documents required</span></a>'
            )
            item_list.append({
                "@type": "ListItem",
                "position": position,
                "url": f"https://www.instantprofessionals.in/{page}",
                "name": f"{item['shortName']} document checklist",
            })
            position += 1
        directory.append(
            f'<section class="ip-section" id="{key}"><div class="ip-container">'
            f'<div class="ip-section-head"><span class="ip-eyebrow">{esc(label.upper())}</span>'
            f"<h2>{esc(label)}</h2>"
            f"<p>Each link opens the matching service page, where the documents required are listed in HTML and the printable PDF stays gated.</p></div>"
            f'<div class="ip-checklist-dir">{"".join(links)}</div>'
            f"</div></section>"
        )

    faqs = [
        (
            "What is a compliance checklist on this website?",
            "It is a list of documents and details to obtain from the client for a named service. It is not a filing procedure, fee quote or approval guarantee.",
        ),
        (
            "What documents are required for business registration in India?",
            "The papers depend on the structure and the registration. Company, LLP and OPC files usually need promoter identity and address proof, proposed names, capital or contribution details, DSC and registered-office proof. GST, FSSAI, Udyam and IEC each have their own client list on the matching service page.",
        ),
        (
            "Are GST and other pan-India checklists limited to Noida?",
            "No. GST registration and the other pan-India services on this site are all-India. Company registration in Noida is a separate local page for founders incorporating in Noida, Greater Noida West or Uttar Pradesh.",
        ),
        (
            "Can I download a checklist PDF without the form?",
            "The HTML summary of key documents is visible on each service page. The printable client document checklist PDF unlocks after the existing name and WhatsApp or email form.",
        ),
        (
            "Do these checklists include filing steps?",
            "No. The checklists cover documents and details required from the client only. Process, fees and portal steps stay on the commercial service pages.",
        ),
    ]
    faq_html = "".join(
        f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in faqs
    )
    faq_schema = [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
        for q, a in faqs
    ]
    schema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "@id": "https://www.instantprofessionals.in/guides/document-checklists.html#webpage",
                "url": "https://www.instantprofessionals.in/guides/document-checklists.html",
                "name": "Compliance Checklists and Documents Required in India | Instant Professionals",
                "description": "Browse business registration and compliance document checklists for India. See documents required for GST, company, FSSAI, trademark and related filings.",
                "isPartOf": {"@id": "https://www.instantprofessionals.in/#website"},
                "about": {"@id": "https://www.instantprofessionals.in/#organization"},
                "inLanguage": "en-IN",
                "dateModified": TODAY,
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.instantprofessionals.in/"},
                    {"@type": "ListItem", "position": 2, "name": "Guides", "item": "https://www.instantprofessionals.in/guides/"},
                    {"@type": "ListItem", "position": 3, "name": "Document checklists", "item": "https://www.instantprofessionals.in/guides/document-checklists.html"},
                ],
            },
            {
                "@type": "ItemList",
                "name": "Instant Professionals document checklists",
                "numberOfItems": len(item_list),
                "itemListElement": item_list,
            },
            {"@type": "FAQPage", "mainEntity": faq_schema},
        ],
    }

    title = "Compliance Checklists and Documents Required in India | Instant Professionals"
    description = "Browse business registration and compliance document checklists for India. See documents required for GST, company, FSSAI, trademark and related filings."
    return f"""<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title>{title}</title>
  <meta name="description" content="{description}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://www.instantprofessionals.in/guides/document-checklists.html">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Instant Professionals">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{description}">
  <meta property="og:url" content="https://www.instantprofessionals.in/guides/document-checklists.html">
  <meta property="og:image" content="https://www.instantprofessionals.in/assets/img/og-image-1200x630.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:locale" content="en_IN">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{title}">
  <meta name="twitter:description" content="{description}">
  <meta name="twitter:image" content="https://www.instantprofessionals.in/assets/img/og-image-1200x630.jpg">
  <meta name="theme-color" content="#071B3F">
  <link rel="icon" href="../assets/img/favicon/favicon.ico?v=20261228-logo">
  <link rel="apple-touch-icon" href="../assets/img/favicon/apple-touch-icon.png?v=20261228-logo">
  <link rel="stylesheet" href="../assets/vendor/bootstrap-icons/bootstrap-icons.css">
  <link rel="stylesheet" href="../assets/css/service-page-v3.css?v=20260820-mobile-1">
  <link rel="stylesheet" href="../assets/css/guides.css?v=20261229-questionnaire">
  <link rel="stylesheet" href="../assets/css/document-checklists.css?v=20270102-checklists">
  <script type="application/ld+json">{json.dumps(schema, ensure_ascii=False, separators=(",", ":"))}</script>
</head>
<body>
<a class="skip-link" href="#main-content">Skip to main content</a>
<header class="ip-header">
  <div class="ip-container ip-header-inner">
    <a class="ip-brand" href="../index.html" aria-label="Instant Professionals home">
      <picture><source srcset="../assets/img/logo-64.webp?v=20261228-logo" type="image/webp"><img src="../assets/img/logo-64.png?v=20261228-logo" alt="Instant Professionals logo" width="64" height="64" decoding="async"></picture>
      <span>Instant Professionals<small>COMPLIANCE • TAX • ADVISORY</small></span>
    </a>
    <button class="ip-nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><i class="bi bi-list" aria-hidden="true"></i><span>Menu</span></button>
    <nav id="site-nav" class="ip-nav" aria-label="Primary navigation">
      <a href="../index.html">Home</a>
      <a href="../services.html">All services</a>
      <a href="./">Guides</a>
      <a href="document-checklists.html" aria-current="page">Checklists</a>
      <a href="../index.html#contact">Contact</a>
    </nav>
  </div>
</header>
<main id="main-content">
  <nav class="ip-breadcrumb ip-container" aria-label="Breadcrumb"><a href="../index.html">Home</a><span aria-hidden="true">›</span><a href="./">Guides</a><span aria-hidden="true">›</span><span aria-current="page">Document checklists</span></nav>
  <section class="ip-hero ip-guide-hero ip-checklist-hero"><div class="ip-container">
    <span class="ip-eyebrow">DOCUMENT CHECKLISTS • INDIA</span>
    <h1>Compliance checklists and documents required in India</h1>
    <p class="ip-lead">Use this hub to find the documents and details required for a registration, return or related filing. Each checklist stays on its commercial service page. GST registration and the other pan-India services are all-India. Official portals prevail over a general list.</p>
    <p class="ip-guide-meta">Updated <time datetime="{TODAY}">2 January 2027</time>.</p>
    <div class="ip-checklist-jump">
      <a href="#featured">Featured checklists</a>
      <a href="#registrations">Registrations</a>
      <a href="#returns">Returns</a>
      <a href="#mca">Company and LLP</a>
    </div>
  </div></section>
  <section class="ip-section" id="featured"><div class="ip-container">
    <div class="ip-section-head"><span class="ip-eyebrow">BUSINESS REGISTRATION DOCUMENTS</span><h2>Business registration documents checklist India</h2><p>These summaries show key client papers for common searches such as GST registration checklist, company registration documents and FSSAI document checklist. The full list and the gated PDF sit on the matching service page.</p></div>
    <div class="ip-checklist-feature-grid">
      {''.join(featured_html)}
    </div>
    <p class="ip-checklist-note">Checklist content covers documents and details required from the client only. It does not replace the service page for fees, eligibility or filing support.</p>
  </div></section>
  {''.join(directory)}
  <section class="ip-section ip-section-alt" id="checklist-questions"><div class="ip-container">
    <div class="ip-section-head"><span class="ip-eyebrow">CHECKLIST QUESTIONS</span><h2>Compliance checklist questions</h2></div>
    <div class="ip-faq">{faq_html}</div>
  </div></section>
  <section class="ip-end-cta"><div class="ip-container ip-end-inner"><div><h2>Need the matching service page?</h2><p>Open the checklist for the service you need, then share the facts for a scoped review.</p></div><a class="ip-primary-button" href="../services.html">Browse all services</a></div></section>
</main>
<footer class="ip-footer">
  <div class="ip-container">
    <div class="ip-footer-grid">
      <div>
        <h2>Instant Professionals</h2>
        <p>A multidisciplinary compliance, tax, corporate and intellectual-property advisory team serving businesses and professionals across India.</p>
      </div>
      <div>
        <h3>Popular services</h3>
        <ul>
          <li><a href="../gst-registration.html">GST Registration</a></li>
          <li><a href="../income-tax-return-filing.html">Income Tax Returns</a></li>
          <li><a href="../private-limited-company-registration.html">Company Incorporation</a></li>
          <li><a href="../trademark-registration.html">Trademark Registration</a></li>
          <li><a href="./">Guides</a></li>
          <li><a href="document-checklists.html">Document checklists</a></li>
        </ul>
      </div>
      <div>
        <h3>Policies</h3>
        <ul>
          <li><a href="../privacy-policy.html">Privacy Policy</a></li>
          <li><a href="../terms.html">Terms of Service</a></li>
          <li><a href="../refund-policy.html">Refund and Cancellation</a></li>
          <li><a href="../sitemap.xml">Sitemap</a></li>
        </ul>
      </div>
      <div>
        <h3>Contact</h3>
        <p><a href="tel:+918209785294">+91 82097 85294</a></p>
        <p><a href="mailto:info@instantprofessionals.in">info@instantprofessionals.in</a></p>
        <p><a href="https://wa.me/918209785294?text=Hi%20Instant%20Professionals%2C%20I%20need%20help%20with%20a%20document%20checklist." target="_blank" rel="noopener" data-cta="footer">WhatsApp</a></p>
      </div>
    </div>
    <div class="ip-footer-bottom">© 2026 Instant Professionals Private Limited.</div>
  </div>
</footer>
<a class="ip-whatsapp" href="https://wa.me/918209785294?text=Hi%20Instant%20Professionals%2C%20I%20need%20help%20with%20a%20document%20checklist." target="_blank" rel="noopener" aria-label="Contact Instant Professionals on WhatsApp" data-cta="floating_button"><i class="bi bi-whatsapp" aria-hidden="true"></i><span>WhatsApp</span></a>
<script defer src="../assets/js/analytics.js?v=20261228-guides"></script>
<script>
document.addEventListener("DOMContentLoaded", function () {{
  var button = document.querySelector(".ip-nav-toggle");
  var navigation = document.getElementById("site-nav");
  if (!button || !navigation) return;
  button.addEventListener("click", function () {{
    var open = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", open ? "false" : "true");
    navigation.classList.toggle("is-open", !open);
    document.body.classList.toggle("nav-open", !open);
  }});
}});
</script>
</body>
</html>
"""


def update_sitemap() -> None:
    path = ROOT / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    loc = "https://www.instantprofessionals.in/guides/document-checklists.html"
    if loc in text:
        return
    entry = f"""  <url>
    <loc>{loc}</loc>
    <lastmod>{TODAY}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
"""
    text = text.replace("</urlset>", entry + "</urlset>")
    path.write_text(text, encoding="utf-8")


def patch_guides_index() -> None:
    path = ROOT / "guides/index.html"
    html_out = path.read_text(encoding="utf-8")
    html_out = ensure_css(html_out, guides=True)
    html_out = add_footer_link(html_out, "document-checklists.html")
    if 'href="document-checklists.html"' not in html_out:
        html_out = html_out.replace(
            '<a href="./" aria-current="page">Guides</a>',
            '<a href="./" aria-current="page">Guides</a>\n      <a href="document-checklists.html">Checklists</a>',
            1,
        )
    old = (
        '<div class="ip-section-head"><span class="ip-eyebrow">FREE SERVICE CHECKLISTS</span>'
        "<h2>Client document checklists on the matching service pages</h2>"
        "<p>Each link opens the matching service page, where the gated client document checklist can be unlocked. "
        "Client document checklist: documents &amp; details we need from you. Official portals and the live service page prevail over a checklist.</p></div>"
    )
    new = (
        '<div class="ip-section-head"><span class="ip-eyebrow">FREE SERVICE CHECKLISTS</span>'
        "<h2>Compliance checklists and documents required</h2>"
        "<p>Each link opens the matching service page, where the documents required are listed in HTML and the gated client document checklist PDF can be unlocked. "
        'See the <a href="document-checklists.html">full document checklist hub</a> for business registration and compliance lists across India. '
        "Official portals and the live service page prevail over a checklist.</p></div>"
    )
    html_out = html_out.replace(old, new)
    path.write_text(html_out, encoding="utf-8")


def patch_services() -> None:
    path = ROOT / "services.html"
    html_out = path.read_text(encoding="utf-8")
    html_out = add_footer_link(html_out, HUB)
    needle = "A preliminary review may show that a different route or combined scope is more appropriate.</p>"
    if "compliance document checklists" not in html_out and needle in html_out:
        html_out = html_out.replace(
            needle,
            needle + ' <a href="guides/document-checklists.html">Open the compliance document checklists</a>.',
            1,
        )
    path.write_text(html_out, encoding="utf-8")


def patch_homepage() -> None:
    path = ROOT / "index.html"
    html_out = path.read_text(encoding="utf-8")
    html_out = add_footer_link(html_out, HUB)
    path.write_text(html_out, encoding="utf-8")


def patch_other_guides() -> None:
    for path in (ROOT / "guides").glob("*.html"):
        if path.name in {"index.html", "document-checklists.html"}:
            continue
        html_out = path.read_text(encoding="utf-8")
        updated = add_footer_link(html_out, "document-checklists.html")
        if updated != html_out:
            path.write_text(updated, encoding="utf-8")


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    entries = []
    updated = []
    for service in data["services"]:
        page = service["page"]
        prefix = service["idPrefix"]
        short_name = service["shortName"]
        documents = documents_from_service(service)
        details = details_from_service(service)
        entries.append({
            "page": page,
            "shortName": short_name,
            "prefix": prefix,
            "anchor": prefix,
            "documents": documents,
            "details": details,
        })
        if patch_service_page(ROOT / page, short_name, prefix, documents, details, gated_pdf=True):
            updated.append(page)

    for page, extra in REGISTRATION_EXTRAS.items():
        entries.append({
            "page": page,
            "shortName": extra["shortName"],
            "prefix": extra["idPrefix"],
            "anchor": extra["idPrefix"],
            "documents": extra["documents"],
            "details": extra["details"],
        })
        if patch_service_page(ROOT / page, extra["shortName"], extra["idPrefix"], extra["documents"], extra["details"], gated_pdf=False):
            updated.append(page)

    missing = [page for _, _, pages in CATEGORIES for page in pages if page not in {e["page"] for e in entries}]
    if missing:
        raise SystemExit(f"Hub categories missing pages: {missing}")

    (ROOT / HUB).write_text(hub_page(entries), encoding="utf-8")
    patch_guides_index()
    patch_services()
    patch_homepage()
    patch_other_guides()
    update_sitemap()
    print(f"updated {len(updated)} service pages")
    for page in updated:
        print(page)


if __name__ == "__main__":
    main()
