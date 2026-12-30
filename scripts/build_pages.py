#!/usr/bin/env python3
"""Stage only public web assets. Backend code, secrets and databases are never published."""
from pathlib import Path
import hashlib
import re
import shutil
from html import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '_site'
PUBLIC_EXTENSIONS = {'.html', '.css', '.js', '.json', '.xml', '.txt', '.ico', '.png', '.jpg',
                     '.jpeg', '.webp', '.svg', '.gif', '.woff', '.woff2', '.ttf', '.eot', '.map', '.pdf', '.webmanifest'}
PUBLIC_DIRS = {'assets', 'payments', 'pay', 'ai', 'forms', 'seo', 'guides'}

# Legacy addresses observed in GA4. Keep these out of the sitemap; their
# destinations are the existing canonical pages. GitHub Pages has no redirect config.
LEGACY_ROUTES = {
    'about.html': '/#about',
    'about-us/index.html': '/#about',
    'contact.html': '/#contact',
    'cancellation-policy/index.html': '/refund-policy.html',
    'disclaimer/index.html': '/terms.html',
    'terms-and-conditions.html': '/terms.html',
    'products/index.html': '/services.html',
    'shop/index.html': '/services.html',
}

def write_legacy_routes():
    for filename, destination in LEGACY_ROUTES.items():
        target = OUT / filename
        target.parent.mkdir(parents=True, exist_ok=True)
        url = escape('https://www.instantprofessionals.in' + destination, quote=True)
        target.write_text(
            '<!doctype html><html lang="en-IN"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex,follow">'
            '<title>Page moved | Instant Professionals</title>'
            f'<link rel="canonical" href="{url}">'
            f'<meta http-equiv="refresh" content="0;url={url}"></head>'
            f'<body><main><h1>Page moved</h1><p><a href="{url}">'
            'Continue to Instant Professionals</a>.</p></main></body></html>',
            encoding='utf-8',
        )

def public(path):
    parts = path.parts
    if any(part.startswith('.') for part in parts):
        return len(parts) == 1 and path.name == '.nojekyll'
    if any(part in {'backend', 'node_modules', 'test', 'tests', 'data'} for part in parts):
        return False
    return (len(parts) == 1 or parts[0] in PUBLIC_DIRS) and (path.suffix.lower() in PUBLIC_EXTENSIONS or path.name == 'CNAME')


SERVICE_FORM = re.compile(r'<form class="ip-enquiry-form" data-service="([^"]+)"\s*>.*?</form>', re.S)


def website_enquiries(html, endpoint, page):
    """Upgrade WhatsApp-only cards while keeping each page's exact package options."""
    if page == 'fssai-registration.html':
        marker = 'Application support does not guarantee authority approval or processing time.</p>'
        assert marker in html
        html = html.replace(marker, marker + '<div class="ip-form-card"><form class="ip-enquiry-form" data-service="FSSAI Registration"></form></div>')
        html = html.replace('assets/js/analytics.js?v=20260929-1', 'assets/js/enquiry.js')

    def card(match):
        service = match[1]
        package = re.search(r'<select[^>]+name="package"[^>]*>.*?</select>', match[0], re.S)
        options = ('<div class="ip-field"><label for="enquiry-package">Package</label>' + package[0] + '</div>') if package else ''
        summary = 'Package and message (optional)' if package else 'Message (optional)'
        return f'''<form class="ip-enquiry-form" data-service="{service}" data-sheet-endpoint="{endpoint}" data-direct method="post">
    <input type="hidden" name="service" value="{service}">
    <div hidden><input name="website" tabindex="-1" autocomplete="off"></div>
    <div class="ip-field"><label for="enquiry-name">Name (required)</label><input id="enquiry-name" name="name" autocomplete="name" required></div>
    <fieldset style="border:0;padding:0;min-width:0;margin:0">
      <legend style="font-size:14px;font-weight:600;margin-bottom:8px">Enter a phone number or email address</legend>
      <div class="ip-field"><label for="enquiry-phone">Phone</label><input id="enquiry-phone" name="phone" type="tel" autocomplete="tel"></div>
      <div class="ip-field"><label for="enquiry-email">Email</label><input id="enquiry-email" name="email" type="email" autocomplete="email"></div>
    </fieldset>
    <details style="margin-bottom:14px"><summary style="cursor:pointer;padding:10px 0;font-weight:600">{summary}</summary>
      {options}
      <div class="ip-field"><label for="enquiry-message">Message</label><textarea id="enquiry-message" name="message" rows="3"></textarea></div>
    </details>
    <label class="ip-consent"><input name="consent" type="checkbox" required><span>I agree to be contacted about this enquiry and have read the <a href="privacy-policy.html">Privacy Policy</a>.</span></label>
    <button class="ip-submit" type="submit" disabled>Submit enquiry online</button>
    <button class="ip-submit" style="margin-top:10px;background:#fff;color:#075338;border:1px solid currentColor" type="button" data-whatsapp-submit disabled>Continue on WhatsApp</button>
    <p class="ip-form-status" role="status" aria-live="polite"></p>
    <p class="ip-privacy-note">For WhatsApp, review the draft and tap Send in the app.</p>
    <noscript>Please enable JavaScript or use the WhatsApp link below.</noscript>
  </form>'''

    html, count = SERVICE_FORM.subn(card, html)
    if count:
        assert count == 1 and 'assets/js/enquiry.js' in html, page
        html = re.sub(r'Share the basic details\. Your enquiry (?:will open securely|opens) in WhatsApp[^<]+',
                      'Submit here for a reply or continue on WhatsApp.', html)
        print('Direct enquiry:', page)
    for form in re.findall(r'<form\b[^>]*ip-enquiry-form[^>]*>', html):
        assert 'data-sheet-endpoint=' in form, (page, 'unhandled enquiry form')
    return html

def build():
    if OUT.exists():
        raise SystemExit('Use a clean _site directory before building.')
    OUT.mkdir()
    endpoint = re.search(r'data-sheet-endpoint="(https://script.google.com/macros/s/[\w-]+/exec)"',
                         (ROOT / 'index.html').read_text(encoding='utf-8'))[1]
    # Inline before any handlers so there is no extra request or load race.
    receipt = b"<script>" + (ROOT / "assets/js/lead-receipt.js").read_bytes() + b"</script>"
    # Keep existing page-specific versions while expiring cached form scripts.
    revisions = {name: hashlib.sha256((ROOT / 'assets/js' / name).read_bytes()).hexdigest()[:12]
                 for name in ('enquiry.js', 'enquiry-home.js', 'compliance-calendar-lead.js')}
    scripts = re.compile(rb"""(src=["'](?:[^"']*/)?assets/js/((?:enquiry(?:-home)?|compliance-calendar-lead)\.js)(\?[^"']*)?)(?=["'])""")

    def version(match):
        separator = b'&amp;' if match[3] else b'?'
        return match[1] + separator + b'rev=' + revisions[match[2].decode()].encode()

    for source in ROOT.rglob('*'):
        relative = source.relative_to(ROOT)
        if source.is_file() and not source.is_symlink() and public(relative):
            target = OUT / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            if source.suffix == '.html':
                content = source.read_bytes()
                if b'ip-enquiry-form' in content or relative.name == 'fssai-registration.html':
                    content = website_enquiries(content.decode(), endpoint, relative.name).encode()
                if b'data-sheet-endpoint=' in content or b'compliance-calendar-lead.js' in content or relative.name == 'ai-business-automation.html':
                    assert b'</head>' in content, relative
                    content = content.replace(b'</head>', receipt + b'</head>', 1)
                target.write_bytes(scripts.sub(version, content))
            else:
                shutil.copyfile(source, target)
    write_legacy_routes()
    assert (OUT / 'index.html').exists()
    assert (OUT / 'payments' / 'index.html').exists()
    assert not (OUT / 'payments' / 'backend').exists()
    print('Public website staged in _site; backend excluded.')

if __name__ == '__main__':
    build()
