const {readFileSync, existsSync} = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');

const hub = read('guides/document-checklists.html');
assert.match(hub, /Compliance Checklists and Documents Required in India/);
assert.match(hub, /Business registration documents checklist India/);
assert.match(hub, /What documents are required for business registration in India\?/);
assert.match(hub, /all-India/);
assert.doesNotMatch(hub, /assets\/downloads\/Instant-Professionals-.*Checklist\.pdf/);
assert.match(hub, /gst-registration\.html#gst-checklist-document-checklist/);
assert.match(hub, /FAQPage/);
assert.equal((hub.match(/<h1>/g) || []).length, 1);

const gst = read('gst-registration.html');
assert.match(gst, /id="gst-checklist-document-checklist"/);
assert.match(gst, /Documents required for All-India GST Registration/);
assert.match(gst, /ip-lead-magnet-form/);
assert.match(gst, /data-pdf-name="Instant-Professionals-All-India-GST-Registration-Checklist\.pdf"/);
assert.match(gst, /gst-checklist-name/);
assert.match(gst, /guides\/document-checklists\.html/);
assert.match(read('sitemap.xml'), /guides\/document-checklists\.html/);
assert.match(read('guides/index.html'), /document-checklists\.html/);
assert.match(read('udyam-registration.html'), /paperless/);
assert.doesNotMatch(read('private-limited-company-registration.html'), /unlock the printable PDF/);
assert.ok(existsSync(path.join(root, 'assets/css/document-checklists.css')));
console.log('PASS: checklist hub, on-page summaries and gated PDF wiring');
