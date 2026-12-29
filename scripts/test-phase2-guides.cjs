const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');

const checker = require(path.join(root, 'assets/js/fssai-category-checker.js'));

assert.equal(checker.recommend({turnover:'upto_1_5', activity:'restaurant', multiState:false}).category, 'Basic Registration');
assert.equal(checker.recommend({turnover:'1_5_to_50', activity:'retail', multiState:false}).category, 'State Licence');
assert.equal(checker.recommend({turnover:'above_50', activity:'manufacturing', multiState:false}).category, 'Central Licence');
assert.equal(checker.recommend({turnover:'upto_1_5', activity:'importer', multiState:false}).category, 'Central Licence');
assert.equal(checker.recommend({turnover:'upto_1_5', activity:'ecommerce', multiState:false}).category, 'Central Licence');
assert.equal(checker.recommend({turnover:'upto_1_5', activity:'restaurant', multiState:true}).category, 'Central Licence');
assert.equal(checker.recommend({turnover:'upto_1_5', activity:'caterer', multiState:false}).category, 'State Licence');
assert.equal(checker.recommend({turnover:'upto_1_5', activity:'hawker', multiState:false}).category, 'Basic Registration');
assert.equal(checker.recommend({turnover:'1_5_to_50', activity:'hotel', hotelStars:'five_plus', multiState:false}).category, 'Central Licence');
assert.equal(checker.recommend({}).ok, false);

const wa = checker.whatsappUrl(
  checker.recommend({turnover:'upto_1_5', activity:'restaurant', multiState:false}),
  {turnoverLabel:'Up to ₹1.5 crore', multiState:false}
);
assert.match(wa, /^https:\/\/wa\.me\/918209785294\?text=/);
assert.match(decodeURIComponent(wa), /FSSAI Category Checker/);

const lead = readFileSync(path.join(root, 'assets/js/compliance-calendar-lead.js'), 'utf8');
assert.match(lead, /generate_lead/);
assert.match(lead, /Q1 2027 Compliance Calendar PDF/);
assert.match(lead, /script\.google\.com\/macros\/s\//);
assert.match(lead, /Instant-Professionals-Q1-2027-Compliance-Calendar\.pdf/);
assert.match(lead, /data-pdf-path/);
assert.match(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /Instant-Professionals-All-India-GST-Registration-Checklist\.pdf/);
assert.match(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /ip-lead-magnet-form/);
assert.match(readFileSync(path.join(root, 'company-annual-filing.html'), 'utf8'), /Instant-Professionals-ROC-Annual-Filing-Checklist\.pdf/);
assert.match(readFileSync(path.join(root, 'company-annual-filing.html'), 'utf8'), /ip-lead-magnet-form/);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /Instant-Professionals-All-India-GST-Registration-Checklist\.pdf/);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /Instant-Professionals-ROC-Annual-Filing-Checklist\.pdf/);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /Instant-Professionals-Company-LLP-Registration-Questionnaire\.pdf/);
assert.match(readFileSync(path.join(root, 'private-limited-company-registration.html'), 'utf8'), /Instant-Professionals-Company-LLP-Registration-Questionnaire\.pdf/);
assert.match(readFileSync(path.join(root, 'llp-registration.html'), 'utf8'), /Instant-Professionals-Company-LLP-Registration-Questionnaire\.pdf/);
assert.match(readFileSync(path.join(root, 'opc-registration.html'), 'utf8'), /Instant-Professionals-Company-LLP-Registration-Questionnaire\.pdf/);
assert.match(readFileSync(path.join(root, 'company-registration-noida.html'), 'utf8'), /Instant-Professionals-Company-LLP-Registration-Questionnaire\.pdf/);
assert.match(readFileSync(path.join(root, 'private-limited-company-registration.html'), 'utf8'), /data-questionnaire-download/);
assert.doesNotMatch(readFileSync(path.join(root, 'private-limited-company-registration.html'), 'utf8'), /company-llp-questionnaire-download[\s\S]*ip-lead-magnet-form/);

const pages = [
  'guides/new-tds-forms-income-tax-act-2025.html',
  'guides/fssai-turnover-limits-licence-categories.html',
  'guides/private-limited-vs-llp-vs-opc-2027.html',
  'guides/index.html',
  'guides/january-2027-compliance-calendar.html',
  'guides/february-2027-compliance-calendar.html',
  'guides/march-2027-year-end-compliance-checklist.html',
  'guides/annual-compliance-retainer-fy-2027-28.html',
  'company-registration-noida.html'
];
for (const page of pages) {
  const html = readFileSync(path.join(root, page), 'utf8');
  assert.match(html, /20261228-logo/);
  assert.match(html, /analytics\.js/);
  assert.match(html, /wa\.me\/918209785294/);
}
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /ip-lead-magnet-form/);
assert.match(readFileSync(path.join(root, 'guides/january-2027-compliance-calendar.html'), 'utf8'), /ip-lead-magnet-form/);
assert.match(readFileSync(path.join(root, 'guides/february-2027-compliance-calendar.html'), 'utf8'), /ip-lead-magnet-form/);
assert.match(readFileSync(path.join(root, 'guides/february-2027-compliance-calendar.html'), 'utf8'), /compliance-calendar-lead\.js/);
assert.match(readFileSync(path.join(root, 'guides/february-2027-compliance-calendar.html'), 'utf8'), /Form 131/);
assert.match(readFileSync(path.join(root, 'guides/february-2027-compliance-calendar.html'), 'utf8'), /PMT-06/);
assert.doesNotMatch(readFileSync(path.join(root, 'guides/february-2027-compliance-calendar.html'), 'utf8'), /22 or 24 February 2027/);
assert.match(readFileSync(path.join(root, 'guides/march-2027-year-end-compliance-checklist.html'), 'utf8'), /15 March 2027/);
assert.match(readFileSync(path.join(root, 'guides/annual-compliance-retainer-fy-2027-28.html'), 'utf8'), /₹4,200/);
assert.doesNotMatch(readFileSync(path.join(root, 'guides/annual-compliance-retainer-fy-2027-28.html'), 'utf8'), /retainer (fee|price) of ₹|₹[0-9,]+ retainer/i);
assert.match(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /All-India GST Registration/);
assert.match(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /₹2,500/);
assert.match(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /States and Union Territories/);
assert.doesNotMatch(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /gst-registration-noida\.html/);
assert.doesNotMatch(readFileSync(path.join(root, 'gst-registration.html'), 'utf8'), /Greater Noida West and Noida/);
assert.match(readFileSync(path.join(root, 'company-registration-noida.html'), 'utf8'), /₹9,999/);
assert.doesNotMatch(readFileSync(path.join(root, 'company-registration-noida.html'), 'utf8'), /Google rating|testimonial|Sector \d+/i);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /february-2027-compliance-calendar\.html/);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /march-2027-year-end-compliance-checklist\.html/);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /annual-compliance-retainer-fy-2027-28\.html/);
assert.doesNotMatch(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /gst-registration-noida\.html/);
assert.match(readFileSync(path.join(root, 'guides/index.html'), 'utf8'), /company-registration-noida\.html/);
assert.match(readFileSync(path.join(root, 'private-limited-company-registration.html'), 'utf8'), /company-registration-noida\.html/);
assert.match(readFileSync(path.join(root, 'guides/fssai-turnover-limits-licence-categories.html'), 'utf8'), /fssai-category-checker/);
assert.match(readFileSync(path.join(root, 'guides/private-limited-vs-llp-vs-opc-2027.html'), 'utf8'), /₹9,999/);
assert.doesNotMatch(readFileSync(path.join(root, 'guides/private-limited-vs-llp-vs-opc-2027.html'), 'utf8'), /₹9,998|₹10,000|₹8,999/);

console.log('PASS: phase 2 guide helpers, checker rules and lead-magnet wiring');
