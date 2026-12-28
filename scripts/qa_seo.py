#!/usr/bin/env python3
"""Validate public SEO signals; --git-index checks exact staged paths on Windows."""
import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://www.instantprofessionals.in/"
FOCUS = {"gst-registration.html", "gst-returns.html", "income-tax-return-filing.html",
         "company-annual-filing.html", "mca-name-reservation-search-approval.html",
         "trademark-registration.html", "fssai-registration.html", "roc-search-report.html"}


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.titles, self.descriptions, self.canonicals = [], [], []
        self.links, self.directory_links, self.schemas = [], [], []
        self.anchors, self.assets = set(), []
        self.robots, self.h1, self.refresh = [], 0, False
        self.capture = None
        self.buffer = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.anchors.add(a["id"])
        if tag == "a" and a.get("name"):
            self.anchors.add(a["name"])
        if tag in {"script", "img", "source", "video", "audio", "iframe"} and a.get("src"):
            self.assets.append(a["src"])
        if tag == "video" and a.get("poster"):
            self.assets.append(a["poster"])
        if tag == "link" and set(a.get("rel", "").lower().split()) & {
            "stylesheet", "icon", "apple-touch-icon", "manifest", "preload", "modulepreload"
        } and a.get("href"):
            self.assets.append(a["href"])
        if tag == "title" or (tag == "script" and a.get("type") == "application/ld+json"):
            self.capture, self.buffer = tag, []
        if tag == "h1":
            self.h1 += 1
        if tag == "meta":
            name = a.get("name", "").lower()
            if name == "description":
                self.descriptions.append(a.get("content", "").strip())
            if name == "robots":
                self.robots.extend(a.get("content", "").lower().replace(",", " ").split())
            if a.get("http-equiv", "").lower() == "refresh":
                self.refresh = True
        if tag == "link" and "canonical" in a.get("rel", "").split():
            self.canonicals.append(a.get("href", ""))
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
            if "data-service-link" in a:
                self.directory_links.append(a["href"])

    def handle_data(self, data):
        if self.capture:
            self.buffer.append(data)

    def handle_endtag(self, tag):
        if tag == self.capture:
            value = "".join(self.buffer).strip()
            (self.titles if tag == "title" else self.schemas).append(value)
            self.capture = None


def nodes(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from nodes(child)
    elif isinstance(value, list):
        for child in value:
            yield from nodes(child)


def reference_errors(pages, paths, read):
    """Check local HTML fragments and directly referenced resources, case-sensitively."""
    errors = []
    targets = dict(pages)
    for name, page in pages.items():
        for kind, references in (("link", page.links), ("asset", page.assets)):
            for href in references:
                url = urlsplit(urljoin(SITE + name, href))
                if url.scheme not in {"http", "https"} or url.netloc != urlsplit(SITE).netloc:
                    continue
                target = unquote(url.path).lstrip("/") or "index.html"
                if target.endswith("/"):
                    target += "index.html"
                if target not in paths:
                    errors.append(f"{name}: missing internal {kind} target: {href}")
                    continue
                # Text directives do not name HTML anchors; # and #top are valid
                # browser top-of-document links. File fragments (e.g. PDF) differ.
                fragment = unquote(url.fragment.split(":~:", 1)[0])
                if kind != "link" or not fragment or not target.endswith(".html"):
                    continue
                if target not in targets:
                    targets[target] = Page(read(target))
                if fragment not in targets[target].anchors and fragment.lower() != "top":
                    errors.append(f"{name}: missing internal link fragment: {href}")
    return errors


def sitemap_errors(read, expected):
    """Require complete primary coverage and a single legacy index pointer."""
    errors, locations = [], set()
    namespace = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    try:
        tree = ET.fromstring(read("sitemap.xml"))
        if tree.tag != namespace + "urlset":
            errors.append("sitemap.xml: expected a sitemap urlset")
        order = {"loc": 0, "lastmod": 1, "changefreq": 2, "priority": 3}
        urls = []
        for entry in tree:
            ranks = [order.get(child.tag.rsplit("}", 1)[-1], 99) for child in entry]
            if ranks != sorted(ranks):
                errors.append("sitemap.xml: sitemap children must follow loc/lastmod/changefreq/priority order")
            locs = entry.findall(namespace + "loc")
            if entry.tag != namespace + "url" or len(locs) != 1 or not locs[0].text:
                errors.append("sitemap.xml: each url must have exactly one nonempty loc")
                continue
            urls.append(locs[0].text)
        if len(urls) != len(set(urls)):
            errors.append("sitemap.xml: duplicate URLs")
        for url in urls:
            if url not in expected:
                errors.append(f"sitemap.xml: URL is not a canonical indexable root page: {url}")
        locations.update(urls)
    except (ET.ParseError, OSError) as exc:
        errors.append(f"sitemap.xml: {exc}")
    for url in sorted(set(expected) - locations):
        errors.append(f"Missing from sitemap.xml: {url}")
    try:
        tree = ET.fromstring(read("seo-sitemap.xml"))
        # Preserve the old submitted URL without maintaining duplicate page dates.
        if (tree.tag != namespace + "sitemapindex" or len(tree) != 1 or
                tree[0].tag != namespace + "sitemap" or len(tree[0]) != 1 or
                tree[0][0].tag != namespace + "loc" or
                tree[0][0].text != SITE + "sitemap.xml"):
            errors.append("seo-sitemap.xml: expected one sitemap index entry pointing to sitemap.xml")
    except (ET.ParseError, OSError) as exc:
        errors.append(f"seo-sitemap.xml: {exc}")
    return errors, locations


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--git-index", action="store_true")
    args = parser.parse_args()
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    paths = {p for p in tracked if p}

    def read(path):
        if args.git_index:
            return subprocess.check_output(["git", "show", ":" + path], cwd=ROOT).decode("utf-8-sig")
        return (ROOT / path).read_text(encoding="utf-8-sig")

    errors, warnings = [], []
    pages = {p: Page(read(p)) for p in sorted(paths) if p.endswith(".html") and ("/" not in p or p.startswith("guides/"))}
    indexable = {p: page for p, page in pages.items() if "noindex" not in page.robots and not page.refresh}

    def public_path(name):
        if name == "index.html":
            return ""
        if name == "guides/index.html":
            return "guides/"
        return name

    expected = {urljoin(SITE, public_path(p)): p for p in indexable}
    for name, page in indexable.items():
        canonical = urljoin(SITE, public_path(name))
        if page.canonicals != [canonical]:
            errors.append(f"{name}: expected one self canonical ({canonical})")
        if len(page.titles) != 1 or not page.titles[0]:
            errors.append(f"{name}: expected one nonempty title")
        if len(page.descriptions) != 1 or not page.descriptions[0]:
            errors.append(f"{name}: expected one nonempty description")
        if page.h1 != 1:
            errors.append(f"{name}: expected one H1, got {page.h1}")
        schema_nodes = []
        for schema in page.schemas:
            try:
                schema_nodes.extend(nodes(json.loads(schema)))
            except ValueError as exc:
                errors.append(f"{name}: malformed JSON-LD: {exc}")
        if name in FOCUS:
            services = [n for n in schema_nodes if n.get("@type") == "Service"]
            if len(services) != 1:
                errors.append(f"{name}: expected one Service schema")
            for service in services:
                provider = service.get("provider", {})
                if not provider.get("name"):
                    warnings.append(f"{name}: provider has no inline name (cross-page @id reference)")
        if sum(n.get("@type") == "FAQPage" for n in schema_nodes) > 1:
            errors.append(f"{name}: duplicate FAQPage schema")
        if name == "services.html":
            structured = {n.get("url") for n in schema_nodes if n.get("@type") == "ListItem" and n.get("url")}
            visible = {urljoin(SITE, link) for link in page.directory_links}
            if structured != visible:
                errors.append(f"services.html: ItemList/directory mismatch: {sorted(structured ^ visible)}")
    for attr in ("titles", "descriptions"):
        values = Counter(v for page in indexable.values() for v in getattr(page, attr))
        for value, count in values.items():
            if count > 1:
                errors.append(f"Duplicate {attr}: {value}")

    sitemap_issues, locations = sitemap_errors(read, expected)
    errors.extend(sitemap_issues)
    robots = read("robots.txt")
    # sitemap.xml is the complete URL list. The legacy index is retained for
    # old submissions; robots.txt advertises only the primary sitemap.
    if f"Sitemap: {SITE}sitemap.xml" not in robots:
        errors.append("robots.txt: missing sitemap.xml declaration")
    if "seo-sitemap.xml" in robots:
        errors.append("robots.txt: advertise only the primary sitemap.xml")
    inbound = Counter()
    errors.extend(reference_errors(indexable, paths, read))
    for name, page in indexable.items():
        for href in page.links:
            url = urlsplit(urljoin(SITE + name, href))
            if url.netloc != urlsplit(SITE).netloc:
                continue
            target = unquote(url.path).lstrip("/") or "index.html"
            if target.endswith("/"):
                target += "index.html"
            if target != name and target in indexable:
                inbound[target] += 1
    for name in indexable:
        if not inbound[name] and name != "index.html":
            errors.append(f"Orphan indexable page (no incoming root-page HTML links): {name}")
    for message in warnings:
        print("WARN:", message)
    for message in errors:
        print("FAIL:", message)
    print(f"{'FAIL' if errors else 'PASS'}: {len(indexable)} indexable pages; {len(locations)} sitemap URLs; {len(errors)} errors")
    return bool(errors)


if __name__ == "__main__":
    raise SystemExit(main())
