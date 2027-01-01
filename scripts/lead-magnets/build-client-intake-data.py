#!/usr/bin/env python3
"""Add client-intake fields to service-checklists-data.json and include GST/ROC."""
from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA_PATH = HERE / "service-checklists-data.json"

CARD_BLURB = (
    "Client document checklist: documents & details we need from you. "
    "Enter your name and a WhatsApp/mobile number or email, then confirm consent. "
    "The PDF unlocks immediately."
)

COMMON_ENTITY = [
    {"label": "Name of applicant / entity"},
    {"label": "Constitution", "hint": "Individual / proprietor / partnership / LLP / company / trust / other"},
    {"label": "PAN"},
    {"label": "Registered or business address"},
    {"label": "Mobile and email"},
    {"label": "Authorised signatory", "hint": "Name, designation and mobile"},
    {"label": "Nature of business / activity"},
]

COMPANY = [
    {"label": "Company name"},
    {"label": "CIN"},
    {"label": "Company type", "hint": "Private limited / OPC / public / other"},
    {"label": "Registered office address"},
    {"label": "Authorised and paid-up capital"},
    {"label": "Directors and DIN"},
    {"label": "Authorised signatory and DSC status"},
    {"label": "Mobile and email"},
]

LLP = [
    {"label": "LLP name"},
    {"label": "LLPIN"},
    {"label": "Registered office address"},
    {"label": "Partners and designated partners"},
    {"label": "DPIN / DIN of designated partners"},
    {"label": "Authorised signatory and DSC status"},
    {"label": "Mobile and email"},
]


def row(document, applicable, fmt="Self-attested copy / PDF"):
    return {"document": document, "applicable": applicable, "format": fmt}


def groups(*pairs):
    return [{"heading": heading, "rows": rows} for heading, rows in pairs]


EXTRAS = {
    "FSSAI-Registration": [
        {"label": "Food activities and products handled"},
        {"label": "Operating premises and locations"},
        {"label": "Turnover and capacity, where relevant"},
        {"label": "Existing FSSAI number, if any"},
        {"label": "Proposed route", "hint": "Basic Registration / State Licence / Central Licence, if known"},
    ],
    "Income-Tax-Return-Filing": [
        {"label": "Financial year / tax year"},
        {"label": "Residential status"},
        {"label": "Income sources", "hint": "Salary / business / capital gains / house property / other"},
        {"label": "Bank account for refund"},
        {"label": "Aadhaar, if applicable"},
    ],
    "Trademark-Registration": [
        {"label": "Trademark / word mark"},
        {"label": "Class or classes, if known"},
        {"label": "Goods or services description"},
        {"label": "Date of first use, if claimed"},
        {"label": "Applicant category", "hint": "Individual / startup / small enterprise / other"},
    ],
    "Udyam-Registration": [
        {"label": "Aadhaar of authorised person"},
        {"label": "GSTIN, if applicable"},
        {"label": "NIC activity codes, if known"},
        {"label": "Investment and turnover"},
        {"label": "Existing Udyam or UAM number, if any"},
        {"label": "Bank account details"},
    ],
    "IEC-Registration": [
        {"label": "Date of birth or incorporation"},
        {"label": "Bank account in the entity name"},
        {"label": "Existing IEC, if any"},
        {"label": "GSTIN, if applicable"},
    ],
    "IEC-Modification": [
        {"label": "Existing IEC"},
        {"label": "Fields to be changed"},
        {"label": "Existing value and proposed value"},
        {"label": "GSTIN, if applicable"},
    ],
    "EPF-Registration": [
        {"label": "Date of setup / commencement"},
        {"label": "Employee strength"},
        {"label": "Existing PF code, if any"},
        {"label": "Branch locations"},
        {"label": "Bank account of the establishment"},
    ],
    "ESIC-Registration": [
        {"label": "Date of commencement"},
        {"label": "Employee strength"},
        {"label": "Existing ESIC employer code, if any"},
        {"label": "Branch locations"},
        {"label": "Bank account of the establishment"},
    ],
    "Digital-Signature-Certificate": [
        {"label": "Certificate type", "hint": "Class 3 signing / organisation / other"},
        {"label": "Intended portal or use"},
        {"label": "Validity required"},
        {"label": "Existing DSC expiry, if renewal"},
        {"label": "Aadhaar / passport details for verification"},
    ],
    "PAN-Application": [
        {"label": "Applicant type", "hint": "Individual / HUF / firm / company / other"},
        {"label": "Date of birth or incorporation"},
        {"label": "Father's name, if individual"},
        {"label": "Existing PAN or acknowledgement, if any"},
        {"label": "Purpose", "hint": "New allotment / correction / reprint"},
    ],
    "TAN-Application": [
        {"label": "Applicant category"},
        {"label": "Existing TAN, if any"},
        {"label": "Person responsible for deduction"},
        {"label": "Assessing officer details, if known"},
        {"label": "Purpose", "hint": "New TAN / correction"},
    ],
    "GST-Returns": [
        {"label": "GSTIN"},
        {"label": "Filing scheme", "hint": "Monthly / QRMP"},
        {"label": "Return period(s)"},
        {"label": "Authorised signatory"},
        {"label": "Pending returns or notices, if any"},
    ],
    "GST-LUT": [
        {"label": "GSTIN"},
        {"label": "Financial year"},
        {"label": "Nature of zero-rated supply"},
        {"label": "Previous LUT ARN, if any"},
    ],
    "GST-Registration-Amendment": [
        {"label": "GSTIN"},
        {"label": "Fields to be amended"},
        {"label": "Existing value and proposed value"},
        {"label": "Date of change"},
    ],
    "TDS-Returns": [
        {"label": "TAN"},
        {"label": "Financial year / tax year and quarter"},
        {"label": "Form type", "hint": "Salary / non-salary / TCS, as applicable"},
        {"label": "Authorised signatory"},
    ],
    "TDS-Return-Revision": [
        {"label": "TAN"},
        {"label": "Year, quarter and form"},
        {"label": "Original token / acknowledgement number"},
        {"label": "Entries to be corrected"},
    ],
    "PF-Returns": [
        {"label": "PF establishment code"},
        {"label": "Wage month(s)"},
        {"label": "Authorised contact"},
        {"label": "Employee count for the month"},
    ],
    "ESI-Returns": [
        {"label": "ESIC employer code"},
        {"label": "Contribution month(s)"},
        {"label": "Authorised contact"},
        {"label": "Employee count for the month"},
    ],
    "LLP-Annual-Filing": LLP[1:] + [
        {"label": "Financial year"},
        {"label": "Turnover and contribution"},
        {"label": "Whether Form 8 / Form 11 already filed"},
    ],
    "OPC-Annual-Filing": COMPANY[1:] + [
        {"label": "Financial year"},
        {"label": "Turnover"},
        {"label": "Auditor name and membership number"},
        {"label": "Date financial statements were approved"},
    ],
    "Add-a-Director": COMPANY[1:] + [
        {"label": "Proposed director name"},
        {"label": "Proposed DIN, if already allotted"},
        {"label": "Proposed designation and appointment date"},
        {"label": "Existing DSC of proposed director, if any"},
    ],
    "Director-Resignation-Removal": COMPANY[1:] + [
        {"label": "Director name and DIN"},
        {"label": "Resignation or removal"},
        {"label": "Effective date"},
    ],
    "Change-Registered-Office": COMPANY[1:] + [
        {"label": "Current registered office"},
        {"label": "Proposed registered office"},
        {"label": "Date of change"},
        {"label": "Whether change is within city / ROC / State"},
    ],
    "Company-Name-Change": COMPANY[1:] + [
        {"label": "Proposed names in priority order"},
        {"label": "Existing RUN SRN, if any"},
        {"label": "Reason for change"},
    ],
    "LLP-Name-Change": LLP[1:] + [
        {"label": "Proposed names in priority order"},
        {"label": "Existing RUN-LLP SRN, if any"},
        {"label": "Reason for change"},
    ],
    "LLP-Name-Change-Procedure": LLP[1:] + [
        {"label": "Proposed / reserved name"},
        {"label": "RUN-LLP SRN and validity"},
        {"label": "Name-change clause in the LLP agreement"},
    ],
    "MOA-AOA-Amendment": COMPANY[1:] + [
        {"label": "Clauses to be amended"},
        {"label": "Existing and proposed wording"},
    ],
    "MOA-AOA-Printing": [
        {"label": "Exact company name"},
        {"label": "CIN"},
        {"label": "MOA / AOA version or date"},
        {"label": "Number of copies"},
        {"label": "Paper size and binding"},
        {"label": "Delivery location and recipient"},
        {"label": "Mobile and email"},
    ],
    "Increase-Authorised-Capital": COMPANY[1:] + [
        {"label": "Existing authorised capital"},
        {"label": "Proposed authorised capital"},
        {"label": "Share class, number and face value"},
        {"label": "Current paid-up capital"},
    ],
    "Share-Transfer-Transmission": COMPANY[1:] + [
        {"label": "Share class and quantity"},
        {"label": "Transferor / deceased holder"},
        {"label": "Transferee / claimant"},
        {"label": "Consideration and date, if transfer"},
    ],
    "Change-LLP-Agreement": LLP[1:] + [
        {"label": "Clauses to be changed"},
        {"label": "Proposed effective date"},
        {"label": "Contribution / profit-share, if affected"},
    ],
    "Add-Remove-LLP-Partner": LLP[1:] + [
        {"label": "Incoming or outgoing partner"},
        {"label": "Proposed effective date"},
        {"label": "Contribution and profit-share after change"},
    ],
    "DIN-Application": [
        {"label": "Applicant full name"},
        {"label": "Father's name"},
        {"label": "Date of birth and nationality"},
        {"label": "PAN or passport"},
        {"label": "Residential address"},
        {"label": "Mobile and email"},
        {"label": "Occupation"},
        {"label": "Company CIN or LLP LLPIN, if appointment-linked"},
        {"label": "Existing DIN or pending SRN, if any"},
    ],
    "DIN-Application-Documents-Process": [
        {"label": "Applicant full name"},
        {"label": "Father's name"},
        {"label": "Date of birth and nationality"},
        {"label": "PAN or passport"},
        {"label": "Residential address"},
        {"label": "Mobile and email"},
        {"label": "Occupation"},
        {"label": "CIN or LLPIN, if applicable"},
        {"label": "Existing DIN, if any"},
    ],
    "Change-DIN-Particulars": [
        {"label": "DIN / DPIN"},
        {"label": "Current name as on MCA"},
        {"label": "Field to be changed"},
        {"label": "Existing value and proposed value"},
        {"label": "Date of change"},
        {"label": "Mobile and email"},
        {"label": "Associated company / LLP, if any"},
    ],
    "DIR-3-KYC": [
        {"label": "DIN"},
        {"label": "Name as on MCA"},
        {"label": "PAN"},
        {"label": "Aadhaar, if applicable"},
        {"label": "Residential address"},
        {"label": "Mobile and email"},
        {"label": "Last KYC acknowledgement, if any"},
        {"label": "DSC status"},
    ],
    "DIN-Surrender": [
        {"label": "DIN / DPIN"},
        {"label": "Name of DIN holder"},
        {"label": "PAN"},
        {"label": "Reason for surrender"},
        {"label": "Past and present associations"},
        {"label": "Mobile and email"},
    ],
    "Appointment-of-Auditor": COMPANY[1:] + [
        {"label": "Proposed auditor / firm"},
        {"label": "Auditor membership / FRN"},
        {"label": "Appointment period"},
        {"label": "Whether first auditor or subsequent appointment"},
    ],
    "Commencement-of-Business": COMPANY[1:] + [
        {"label": "Date of incorporation"},
        {"label": "Subscriber share amounts"},
        {"label": "Company bank account"},
        {"label": "Registered-office verification status"},
    ],
    "MCA-Name-Reservation": [
        {"label": "Purpose", "hint": "New company / new LLP / existing-entity name change"},
        {"label": "Entity type"},
        {"label": "Preferred names in priority order"},
        {"label": "Proposed activities"},
        {"label": "Existing CIN or LLPIN, if name change"},
        {"label": "Trademark or brand details, if any"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory"},
    ],
    "Company-Strike-Off": COMPANY[1:] + [
        {"label": "Date of incorporation"},
        {"label": "Whether business commenced"},
        {"label": "Latest accounts year"},
        {"label": "Bank account status"},
    ],
    "LLP-Strike-Off": LLP[1:] + [
        {"label": "Date of incorporation"},
        {"label": "Whether business commenced"},
        {"label": "Latest accounts year"},
    ],
    "Dissolution-of-Firm": [
        {"label": "Firm name"},
        {"label": "Firm PAN"},
        {"label": "State of registration, if registered"},
        {"label": "Partners"},
        {"label": "Proposed dissolution date"},
        {"label": "GSTIN / TAN, if any"},
        {"label": "Mobile and email"},
        {"label": "Authorised partner"},
    ],
    "GST-Cancellation": [
        {"label": "GSTIN"},
        {"label": "Legal name"},
        {"label": "Taxpayer type"},
        {"label": "Reason for cancellation"},
        {"label": "Proposed effective date"},
        {"label": "Authorised signatory"},
        {"label": "Mobile and email"},
        {"label": "Pending returns or notices, if any"},
    ],
    "Trademark-Objection-Reply": [
        {"label": "Application number"},
        {"label": "Mark and class"},
        {"label": "Applicant name"},
        {"label": "Examination report date"},
        {"label": "Current status"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory / agent"},
    ],
    "Trademark-Opposition": [
        {"label": "Application / opposition number"},
        {"label": "Mark and class"},
        {"label": "Whether applicant or opponent"},
        {"label": "Journal publication details"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory / agent"},
    ],
    "Trademark-Renewal": [
        {"label": "Registration number"},
        {"label": "Mark and class"},
        {"label": "Proprietor name"},
        {"label": "Recorded expiry date"},
        {"label": "Address for service"},
        {"label": "Mobile and email"},
    ],
    "Trademark-Assignment": [
        {"label": "Application or registration number"},
        {"label": "Mark and class"},
        {"label": "Assignor"},
        {"label": "Assignee"},
        {"label": "Whether with or without goodwill"},
        {"label": "Effective date"},
        {"label": "Mobile and email"},
    ],
    "Trademark-Rectification": [
        {"label": "Application or registration number"},
        {"label": "Mark and class"},
        {"label": "Requested correction or removal"},
        {"label": "Applicant / proprietor"},
        {"label": "Mobile and email"},
    ],
    "Trademark-Watch-Service": [
        {"label": "Application number"},
        {"label": "Mark and class"},
        {"label": "Applicant / proprietor"},
        {"label": "Current status, if known"},
        {"label": "Reporting contact"},
        {"label": "Mobile and email"},
    ],
    "Trademark-Watch-Service-Cost": [
        {"label": "Application number(s) or mark details"},
        {"label": "Status follow-up or conflict monitoring"},
        {"label": "Classes and goods / services, if monitoring"},
        {"label": "Reporting contact"},
        {"label": "Mobile and email"},
    ],
    "Trademark-Withdrawal": [
        {"label": "Application or proceeding number"},
        {"label": "Mark and class"},
        {"label": "What is to be withdrawn"},
        {"label": "Applicant / party"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory"},
    ],
    "International-Trademark-Registration": [
        {"label": "Applicant name and constitution"},
        {"label": "Nationality / domicile / establishment"},
        {"label": "Mark"},
        {"label": "Goods or services and classes"},
        {"label": "Home application or registration, if any"},
        {"label": "Target countries or regions"},
        {"label": "Mobile and email"},
    ],
    "Copyright-Application": [
        {"label": "Title of the work"},
        {"label": "Category of work"},
        {"label": "Applicant name and address"},
        {"label": "Author name, if different"},
        {"label": "Publication status"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory"},
    ],
    "Patent-Registration": [
        {"label": "Applicant name and constitution"},
        {"label": "Inventor name(s)"},
        {"label": "Title of the invention"},
        {"label": "Technical field"},
        {"label": "Any prior disclosure dates"},
        {"label": "Earlier application numbers, if any"},
        {"label": "Mobile and email"},
    ],
    "Accounting-Bookkeeping": [
        {"label": "Entity name and constitution"},
        {"label": "PAN / GSTIN, if any"},
        {"label": "Accounting software"},
        {"label": "Period to be covered"},
        {"label": "Number of bank accounts"},
        {"label": "Approximate monthly volume"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory"},
    ],
    "Virtual-CFO": [
        {"label": "Entity name and constitution"},
        {"label": "Reporting users"},
        {"label": "Internal finance owner"},
        {"label": "Current systems"},
        {"label": "Reporting frequency required"},
        {"label": "Mobile and email"},
    ],
    "CMA-Project-Report": [
        {"label": "Entity name and constitution"},
        {"label": "Lender and facility type"},
        {"label": "Proposed facility amount"},
        {"label": "Reporting horizon"},
        {"label": "Whether CMA data, project report, or both"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory"},
    ],
    "Online-CA-Services": [
        {"label": "Name of individual or entity"},
        {"label": "Constitution, if a business"},
        {"label": "PAN"},
        {"label": "Service required"},
        {"label": "Period / financial year"},
        {"label": "Mobile and email"},
        {"label": "Any notice or deadline"},
    ],
    "ROC-Search-Report": [
        {"label": "Company name"},
        {"label": "CIN, if known"},
        {"label": "Purpose of the search"},
        {"label": "Intended recipient"},
        {"label": "Search period / cut-off date"},
        {"label": "Required delivery date"},
        {"label": "Mobile and email"},
    ],
    "ROC-Search-Report-Format": [
        {"label": "Company name"},
        {"label": "CIN, if known"},
        {"label": "Purpose"},
        {"label": "Periods or records to examine"},
        {"label": "Intended recipient"},
        {"label": "Required date"},
        {"label": "Mobile and email"},
    ],
    "Tax-Notice-Response": [
        {"label": "Taxpayer name"},
        {"label": "PAN"},
        {"label": "Assessment / tax year"},
        {"label": "Notice section and DIN, if shown"},
        {"label": "Response date on the notice"},
        {"label": "Mobile and email"},
        {"label": "Authorised signatory"},
    ],
    "NRI-Property-Sale-Lower-TDS": [
        {"label": "Seller name"},
        {"label": "PAN"},
        {"label": "Passport number"},
        {"label": "Residential status"},
        {"label": "Overseas address and contact"},
        {"label": "Property address"},
        {"label": "Buyer name and PAN"},
        {"label": "Proposed sale consideration"},
        {"label": "Mobile and email"},
    ],
    "Logo-Design": [
        {"label": "Exact brand name and spelling"},
        {"label": "Tagline, if any"},
        {"label": "Business activity"},
        {"label": "Intended uses"},
        {"label": "Preferred colours or styles"},
        {"label": "Approval contact"},
        {"label": "Mobile and email"},
    ],
    "Digital-Marketing": [
        {"label": "Business name"},
        {"label": "Products or services"},
        {"label": "Target audience and locations"},
        {"label": "Campaign objective"},
        {"label": "Website and social profile links"},
        {"label": "Approval contact"},
        {"label": "Mobile and email"},
    ],
    "AI-Business-Automation": [
        {"label": "Name"},
        {"label": "Business type and industry"},
        {"label": "Primary need"},
        {"label": "What you want to achieve"},
        {"label": "Whether human review is required"},
        {"label": "WhatsApp / phone"},
        {"label": "Email"},
    ],
    "Compliance-Handover": [
        {"label": "Entity or client reference"},
        {"label": "Service and reporting period"},
        {"label": "Purpose and intended recipient"},
        {"label": "Agreed scope or exclusions"},
        {"label": "Preparer, reviewer and client approver"},
        {"label": "Agreed delivery date"},
        {"label": "Mobile and email"},
    ],
}

DOC_GROUPS = {
    "FSSAI-Registration": groups(
        ("Individual / Proprietor", [
            row("Photograph of the applicant", "Proprietor / individual FBO", "Scan / PDF"),
            row("Government-issued photo ID", "Proprietor / individual FBO", "Self-attested copy"),
            row("PAN of the proprietor", "If available / if FoSCoS asks", "Self-attested copy"),
        ]),
        ("Partnership / LLP / Company", [
            row("PAN of the firm, LLP or company", "Entity applicants", "Self-attested copy"),
            row("Constitution papers", "Partnership deed, LLP agreement or incorporation papers", "Self-attested copy / PDF"),
            row("Photo ID and photograph of authorised person", "Entity applicants", "Self-attested copy / scan"),
            row("Authorisation letter or board resolution", "If the signatory is not the proprietor", "PDF / signed copy"),
        ]),
        ("Premises and activity", [
            row("Proof of business address", "If different from the address on the photo ID", "Self-attested copy"),
            row("List of food activities, products and premises", "All applicants", "PDF / written list"),
            row("Turnover and capacity records", "Where the category depends on them", "PDF / scan"),
            row("Existing FSSAI registration, licence or application", "If any", "PDF"),
            row("FoSCoS licence document list papers", "State or Central Licence route", "As listed on FoSCoS"),
            row("Layout / NOC / water test, if listed for the activity", "Licence cases where FoSCoS asks", "PDF / scan"),
        ]),
    ),
    "Trademark-Registration": groups(
        ("Applicant", [
            row("PAN of the applicant", "All applicants", "Self-attested copy"),
            row("Aadhaar or passport", "Individual applicants", "Self-attested copy"),
            row("Constitution papers", "Firm, LLP, company, trust", "Self-attested copy / PDF"),
            row("MSME / startup certificate", "If claiming that applicant category", "PDF"),
            row("Power of attorney / authorisation", "If an agent files", "Signed copy / PDF"),
        ]),
        ("Mark and use", [
            row("Clear representation of the word mark or logo", "All applications", "JPEG / PDF"),
            row("Goods or services description", "All applications", "Written list / PDF"),
            row("User affidavit and dated use evidence", "If earlier use is claimed", "PDF / scan"),
            row("Priority document", "If convention priority is claimed", "Certified copy / PDF"),
            row("Earlier applications, certificates or notices", "If any", "PDF"),
        ]),
    ),
    "Add-a-Director": groups(
        ("Company", [
            row("Certificate of incorporation and CIN", "Company", "PDF"),
            row("MOA and AOA", "Company", "PDF"),
            row("Current list of directors", "Company", "PDF / written list"),
            row("Board or member approval records", "As the appointment route requires", "Signed copy / PDF"),
        ]),
        ("Proposed director", [
            row("PAN", "Indian resident director", "Self-attested copy"),
            row("Aadhaar or passport", "Identity", "Self-attested copy"),
            row("Address proof", "Proposed director", "Self-attested copy"),
            row("Photograph", "Proposed director", "Scan"),
            row("Existing DIN allotment letter", "If DIN already held", "PDF"),
            row("DIR-2 consent and eligibility declaration", "Appointment", "Signed original / scan"),
            row("Interest in other entities, Form MBP-1", "If the form or company asks", "Signed copy"),
            row("DSC of the proposed director", "If already available", "Token details"),
            row("Earlier MCA queries or SRN", "If any", "PDF"),
        ]),
    ),
}

GST_SERVICE = {
    "page": "gst-registration.html",
    "slug": "All-India-GST-Registration",
    "idPrefix": "gst-checklist",
    "shortName": "All-India GST Registration",
    "headerLabel": "ALL-INDIA GST REGISTRATION",
    "title": "All-India GST Registration",
    "cardTitle": "All-India GST Registration Document Checklist (PDF)",
    "cardBlurb": CARD_BLURB,
    "buttonLabel": "Get the GST registration checklist PDF",
    "downloadLabel": "Download Instant Professionals All-India GST Registration Checklist PDF",
}

ROC_SERVICE = {
    "page": "company-annual-filing.html",
    "slug": "ROC-Annual-Filing",
    "idPrefix": "roc-checklist",
    "shortName": "ROC Annual Filing",
    "headerLabel": "ALL-INDIA ROC ANNUAL FILING",
    "title": "ROC Annual Filing (AOC-4 and MGT-7 / MGT-7A)",
    "cardTitle": "Company Annual Filing (AOC-4 & MGT-7/MGT-7A) Checklist (PDF)",
    "cardBlurb": CARD_BLURB,
    "buttonLabel": "Get the ROC annual filing checklist PDF",
    "downloadLabel": "Download Instant Professionals ROC Annual Filing Checklist PDF",
}


def infer_format(text: str) -> str:
    lower = text.lower()
    if "photograph" in lower or "photo" in lower:
        return "Scan / PDF"
    if "original" in lower:
        return "Original"
    if any(word in lower for word in ("invoice", "statement", "return", "challan", "register", "ais", "26as")):
        return "PDF / scan"
    if any(word in lower for word in ("pan", "aadhaar", "passport", "id", "address proof")):
        return "Self-attested copy"
    return "Self-attested copy / PDF"


def fallback_groups(service: dict) -> list:
    docs = service.get("documents") or []
    identity = []
    records = []
    for item in docs:
        applicable = "If this applies to the case"
        target = identity if any(word in item.lower() for word in ("pan", "aadhaar", "photo", "identity", "address", "id", "constitution")) else records
        target.append(row(item, applicable, infer_format(item)))
    result = []
    if identity:
        result.append({"heading": "Identity and constitution", "rows": identity})
    if records:
        result.append({"heading": "Service records and papers", "rows": records})
    if not result:
        result.append({"heading": "Papers to be obtained", "rows": [row("Supporting records named on the service page", "As applicable", "PDF / scan")]})
    existing = " ".join(docs).lower()
    common = []
    if "pan" not in existing:
        common.append(row("PAN of the applicant or entity", "Where a PAN exists or is required", "Self-attested copy"))
    if "address" not in existing:
        common.append(row("Address proof of the applicant or premises", "Where an address record is needed", "Self-attested copy"))
    common.append(row("Authorisation for the signatory", "If the signatory is not the applicant", "Signed copy / PDF"))
    common.append(row("Any earlier acknowledgement, notice or query", "If an earlier filing or notice exists", "PDF"))
    result.append({"heading": "Common client papers", "rows": common})
    return result


def details_for(service: dict) -> list:
    slug = service["slug"]
    extras = EXTRAS.get(slug, [])
    company_slugs = {
        "Add-a-Director", "Director-Resignation-Removal", "Change-Registered-Office",
        "Company-Name-Change", "MOA-AOA-Amendment", "Increase-Authorised-Capital",
        "Share-Transfer-Transmission", "Appointment-of-Auditor", "Commencement-of-Business",
        "Company-Strike-Off", "OPC-Annual-Filing",
    }
    llp_slugs = {
        "LLP-Annual-Filing", "LLP-Name-Change", "LLP-Name-Change-Procedure",
        "Change-LLP-Agreement", "Add-Remove-LLP-Partner", "LLP-Strike-Off",
    }
    if slug in company_slugs:
        base = list(COMPANY)
        extras = [item for item in extras if item["label"] not in {field["label"] for field in COMPANY}]
    elif slug in llp_slugs:
        base = list(LLP)
        extras = [item for item in extras if item["label"] not in {field["label"] for field in LLP}]
    elif slug in {
        "Add-a-Director", "Director-Resignation-Removal", "Change-Registered-Office",
        "Company-Name-Change", "MOA-AOA-Amendment", "Increase-Authorised-Capital",
        "Share-Transfer-Transmission", "Appointment-of-Auditor", "Commencement-of-Business",
        "Company-Strike-Off", "OPC-Annual-Filing",
    }:
        base = list(COMPANY)
    elif slug in {
        "LLP-Annual-Filing", "LLP-Name-Change", "LLP-Name-Change-Procedure",
        "Change-LLP-Agreement", "Add-Remove-LLP-Partner", "LLP-Strike-Off",
    }:
        base = list(LLP)
    elif extras and slug in {
        "DIN-Application", "DIN-Application-Documents-Process", "Change-DIN-Particulars",
        "DIR-3-KYC", "DIN-Surrender", "MCA-Name-Reservation", "MOA-AOA-Printing",
        "Trademark-Objection-Reply", "Trademark-Opposition", "Trademark-Renewal",
        "Trademark-Assignment", "Trademark-Rectification", "Trademark-Watch-Service",
        "Trademark-Watch-Service-Cost", "Trademark-Withdrawal", "International-Trademark-Registration",
        "Copyright-Application", "Patent-Registration", "ROC-Search-Report",
        "ROC-Search-Report-Format", "Tax-Notice-Response", "NRI-Property-Sale-Lower-TDS",
        "Logo-Design", "Digital-Marketing", "AI-Business-Automation", "Compliance-Handover",
        "GST-Returns", "GST-LUT", "GST-Registration-Amendment", "GST-Cancellation",
        "TDS-Returns", "TDS-Return-Revision", "PF-Returns", "ESI-Returns",
        "Accounting-Bookkeeping", "Virtual-CFO", "CMA-Project-Report", "Online-CA-Services",
        "Dissolution-of-Firm",
    }:
        base = []
    else:
        base = list(COMMON_ENTITY)
    seen = set()
    merged = []
    for item in base + extras:
        if item["label"] in seen:
            continue
        seen.add(item["label"])
        merged.append(item)
    if len(merged) < 10:
        for item in COMMON_ENTITY:
            if item["label"] not in seen:
                merged.append(item)
                seen.add(item["label"])
            if len(merged) >= 10:
                break
    merged.append({"label": "Any existing application, notice or reference number"})
    merged.append({"label": "Additional information for this case"})
    return merged


def gst_details():
    return [
        {"label": "Legal name of applicant"},
        {"label": "Trade name, if different"},
        {"label": "Constitution", "hint": "Proprietor / partnership / LLP / company / other"},
        {"label": "PAN"},
        {"label": "State or UT of principal place of business"},
        {"label": "Principal place of business address"},
        {"label": "Additional places of business, if any"},
        {"label": "Mobile and email for OTP"},
        {"label": "Authorised signatory"},
        {"label": "Nature of business and HSN / SAC, if known"},
        {"label": "Date of commencement"},
        {"label": "Existing GSTIN, including cancelled, if any"},
        {"label": "Bank account details, if already available"},
        {"label": "Reason for applying", "hint": "Threshold / voluntary / compulsory / other"},
    ]


def gst_groups():
    return groups(
        ("Individual / Proprietor", [
            row("PAN of the proprietor", "Proprietor", "Self-attested copy"),
            row("Aadhaar of the proprietor", "Proprietor", "Self-attested copy"),
            row("Photograph of the proprietor", "Proprietor", "Scan"),
        ]),
        ("Partnership / LLP", [
            row("PAN of the firm or LLP", "Partnership / LLP", "Self-attested copy"),
            row("Partnership deed or LLP agreement", "Partnership / LLP", "Self-attested copy / PDF"),
            row("LLP incorporation certificate", "LLP", "PDF"),
            row("PAN, Aadhaar and photograph of partners / designated partners", "Partnership / LLP", "Self-attested copy / scan"),
            row("Authorisation letter for the authorised signatory", "Partnership / LLP", "Signed copy"),
        ]),
        ("Company", [
            row("PAN of the company", "Company", "Self-attested copy"),
            row("Certificate of incorporation", "Company", "PDF"),
            row("MOA and AOA", "Company", "PDF"),
            row("Board resolution or authorisation for the signatory", "Company", "Signed copy / PDF"),
            row("PAN, Aadhaar and photograph of directors / authorised signatory", "Company", "Self-attested copy / scan"),
        ]),
        ("Premises and common papers", [
            row("Principal-place address proof", "Owned premises", "Self-attested copy"),
            row("Rent agreement and lessor ownership proof", "Rented or leased premises", "Self-attested copy"),
            row("Consent letter, owner ID and ownership proof", "Shared or consent premises", "Signed copy"),
            row("Bank account proof", "If already available", "Cancelled cheque / PDF"),
            row("IEC, Udyam or shops Act registration", "If applicable", "PDF"),
        ]),
    )


def roc_details():
    return [
        {"label": "Company name"},
        {"label": "CIN"},
        {"label": "Company type", "hint": "Private limited / OPC"},
        {"label": "Financial year"},
        {"label": "Registered office"},
        {"label": "Authorised and paid-up capital"},
        {"label": "Turnover for the year"},
        {"label": "Directors and DIN"},
        {"label": "Auditor name and membership / FRN"},
        {"label": "AGM date or OPC approval date"},
        {"label": "Whether XBRL, CFS, MGT-7A or MGT-8 applies"},
        {"label": "ADT-1 SRN, if available"},
        {"label": "Mobile and email"},
        {"label": "Pending earlier years or MCA notices, if any"},
    ]


def roc_groups():
    return groups(
        ("Accounts and reports", [
            row("Audited financial statements", "Balance sheet, profit and loss, notes, cash flow where required", "Signed PDF"),
            row("Independent Auditor's Report", "Company", "Signed PDF"),
            row("Board's Report with applicable annexures", "Company", "Signed PDF"),
            row("AOC-1", "If subsidiaries, associates or joint ventures exist", "PDF"),
            row("AOC-2", "If related-party disclosures apply", "PDF"),
            row("CSR report / CSR-2 papers", "If section 135 applies", "PDF"),
        ]),
        ("Meetings and registers", [
            row("AGM notice, attendance and minutes", "Unless an OPC exemption applies", "Signed copy / PDF"),
            row("Board meeting records for accounts approval", "Company", "Signed copy / PDF"),
            row("Register of members and share-transfer entries", "Company", "PDF / extract"),
            row("List of directors and KMP with dates of change", "Company", "PDF / written list"),
            row("Shareholder list and shareholding pattern", "MGT-7 / MGT-7A", "PDF"),
        ]),
        ("Signing and portal records", [
            row("DIR-3 KYC acknowledgement", "Directors who must file KYC", "PDF"),
            row("DSC of the signing director", "Filing", "Token details"),
            row("ADT-1 acknowledgement", "Auditor appointment", "PDF"),
            row("Earlier AOC-4 and MGT-7 / MGT-7A acknowledgements", "If already filed or pending", "PDF"),
            row("MGT-8 certificate", "If the capital or turnover test applies", "Signed PDF"),
        ]),
    )


def enrich(service: dict) -> dict:
    service = dict(service)
    service["cardBlurb"] = CARD_BLURB
    if service["slug"] == "All-India-GST-Registration":
        service["clientDetails"] = gst_details()
        service["documentGroups"] = gst_groups()
        return service
    if service["slug"] == "ROC-Annual-Filing":
        service["clientDetails"] = roc_details()
        service["documentGroups"] = roc_groups()
        return service
    service["clientDetails"] = details_for(service)
    service["documentGroups"] = DOC_GROUPS.get(service["slug"]) or fallback_groups(service)
    return service


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    services = [enrich(service) for service in data["services"] if service["slug"] not in {"All-India-GST-Registration", "ROC-Annual-Filing"}]
    services.append(enrich(GST_SERVICE))
    services.append(enrich(ROC_SERVICE))
    data["version"] = 2
    data["notes"] = "Client document checklists: details and papers to be obtained from the client. Re-run generate-service-checklists.mjs. Fee blocks are omitted from these PDFs."
    data["services"] = services
    DATA_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"updated {len(services)} services")


if __name__ == "__main__":
    main()
