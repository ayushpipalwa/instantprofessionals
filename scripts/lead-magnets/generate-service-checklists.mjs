#!/usr/bin/env node
/**
 * Data-driven 2-page A4 service checklist generator.
 * Batches 2 and 3 append entries to service-checklists-data.json and re-run:
 *   node scripts/lead-magnets/generate-service-checklists.mjs
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const DATA_PATH = join(HERE, "service-checklists-data.json");
const OUT_DIR = join(ROOT, "assets/downloads");
const TMP_DIR = join(HERE, ".generated");
const CSS_HREF = pathToFileURL(join(HERE, "service-checklist-print.css")).href;
const LOGO_HREF = pathToFileURL(join(ROOT, "assets/img/logo-192.png")).href;
const MAX_EMPTY_RATIO = 0.10;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function list(items, className = "check") {
  return `<ul class="${className}">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function feeBlock(service) {
  if (!service.fee || !service.fee.starting) {
    return `<div class="fee-box"><p class="price">Scope-based quote confirmed upfront</p><p>${escapeHtml(service.fee?.note || "This service page does not publish a starting professional fee. Instant Professionals confirms the scope and charges in a written quote before work begins.")}</p></div>`;
  }
  return `<div class="fee-box"><p class="price">Starting from ${escapeHtml(service.fee.starting)}</p><p>${escapeHtml(service.fee.note)}</p></div>`;
}

function glanceStrip(service) {
  const glance = service.glance || {};
  return `<div class="glance">
    <div class="card"><span class="label">APPLICABILITY</span>${escapeHtml(glance.applicability || service.whoNeeds)}</div>
    <div class="card"><span class="label">KEY PORTAL</span>${escapeHtml(glance.portal || "Confirm the official portal named on the service page.")}</div>
    <div class="card"><span class="label">FORM / RECORD</span>${escapeHtml(glance.form || "Use the form or record named on the live portal.")}</div>
  </div>`;
}

function renderHtml(service) {
  const pageUrl = `https://www.instantprofessionals.in/${service.page}`;
  const documentNotes = service.documentNotes || [];
  const doubleCheck = service.doubleCheck || service.pitfalls;
  const nextSteps = service.nextSteps || [];
  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(service.title)} | Instant Professionals</title>
  <link rel="stylesheet" href="${CSS_HREF}">
</head>
<body>
  <section class="page">
    <div class="topbar">
      <div class="brand">
        <span class="logo-pill"><img src="${LOGO_HREF}" alt="Instant Professionals logo"></span>
        <div class="brand-name">INSTANT PROFESSIONALS<small>${escapeHtml(service.headerLabel)}</small></div>
      </div>
      <span class="kicker">FREE PRINTABLE CHECKLIST</span>
    </div>
    <div class="page-body">
      <div class="block">
        <div class="hero">
          <span class="kicker">${escapeHtml(service.kicker)}</span>
          <h1>${escapeHtml(service.title)}</h1>
          <p class="lead">${escapeHtml(service.positioning)}</p>
        </div>
      </div>
      <div class="block">
        <h2>At a glance</h2>
        ${glanceStrip(service)}
      </div>
      <div class="block grow">
        <h2>Who needs this / applicability and key rules</h2>
        <p>${escapeHtml(service.whoNeeds)}</p>
        ${list(service.rules)}
        <div class="note">${escapeHtml(service.rulesNote)}</div>
      </div>
      <div class="block grow">
        <h2>Printable document checklist</h2>
        <p>Tick only the papers that apply. The official portal and the current form instructions prevail if they ask for a different combination.</p>
        ${list(service.documents)}
        ${documentNotes.length ? `<div class="note">${documentNotes.map((note) => escapeHtml(note)).join(" ")}</div>` : ""}
      </div>
      <p class="disclaimer">This checklist is general information for preparation. It is not a filing confirmation, approval, or universal statutory document list. Official portals and applicable law prevail.</p>
    </div>
    <div class="footer"><span>instantprofessionals.in • ${escapeHtml(service.shortName)}</span><span>Page 1 of 2</span></div>
  </section>
  <section class="page">
    <div class="topbar">
      <div class="brand">
        <span class="logo-pill"><img src="${LOGO_HREF}" alt="Instant Professionals logo"></span>
        <div class="brand-name">INSTANT PROFESSIONALS<small>${escapeHtml(service.headerLabel)}</small></div>
      </div>
      <span class="kicker">FREE PRINTABLE CHECKLIST</span>
    </div>
    <div class="page-body">
      <div class="block">
        <h1>Process, checks and next step</h1>
        <h2>Step-by-step filing / registration checklist</h2>
        <div class="steps">
          ${service.steps.map((step, index) => `<div class="step"><strong>${index + 1}</strong><div>${escapeHtml(step)}</div></div>`).join("")}
        </div>
      </div>
      <div class="block grow">
        <h2>Common pitfalls and pre-submission checks</h2>
        ${list(service.pitfalls)}
      </div>
      <div class="block grow">
        <div class="grid-2">
          <div class="card">
            <h3>What to double-check before submission</h3>
            ${list(doubleCheck)}
          </div>
          <div class="card green">
            <h3>Post-filing next steps</h3>
            ${list(nextSteps)}
          </div>
        </div>
      </div>
      <div class="block">
        <h2>Published professional fee</h2>
        ${feeBlock(service)}
      </div>
      <div class="block">
        <div class="cta">
          <h2>${escapeHtml(service.shortName)} support</h2>
          <p>Share the facts first. Instant Professionals confirms the applicable route, documents and scope before work begins. Authority processing time is outside professional control.</p>
          <p>Service page: <a href="${pageUrl}">${pageUrl}</a><br>
          WhatsApp: <a href="https://wa.me/918209785294">+91 82097 85294</a><br>
          Email: <a href="mailto:info@instantprofessionals.in">info@instantprofessionals.in</a></p>
        </div>
      </div>
      <p class="disclaimer">Instant Professionals Private Limited. This checklist does not guarantee an authority outcome or processing time. Government fees, GST and third-party costs are extra unless a written quote includes them. © 2026 Instant Professionals.</p>
    </div>
    <div class="footer"><span>instantprofessionals.in • WhatsApp +91 82097 85294</span><span>Page 2 of 2</span></div>
  </section>
</body>
</html>`;
}

function pdfPageCount(pdfPath) {
  const result = spawnSync("pdfinfo", [pdfPath], { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`pdfinfo failed for ${pdfPath}: ${result.stderr || result.stdout}`);
  }
  const match = result.stdout.match(/^Pages:\s+(\d+)/m);
  return match ? Number(match[1]) : 0;
}

async function loadChromium() {
  const require = createRequire(join(ROOT, "scripts/live-checks/package.json"));
  try {
    return require("@playwright/test").chromium;
  } catch (error) {
    throw new Error("Install Playwright first: npm install --prefix scripts/live-checks --ignore-scripts --omit=optional --package-lock=false && cd scripts/live-checks && npx playwright install chromium");
  }
}

async function main() {
  const data = JSON.parse(readFileSync(DATA_PATH, "utf8"));
  const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : "";
  const services = data.services.filter((service) => !only || service.page === only || service.slug === only);
  if (!services.length) throw new Error("No matching services in service-checklists-data.json");

  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(TMP_DIR, { recursive: true });

  const chromium = await loadChromium();
  const browser = await chromium.launch();
  const failures = [];
  try {
    const page = await browser.newPage();
    for (const service of services) {
      const htmlPath = join(TMP_DIR, `${service.slug}.html`);
      const pdfName = `Instant-Professionals-${service.slug}-Checklist.pdf`;
      const pdfPath = join(OUT_DIR, pdfName);
      writeFileSync(htmlPath, renderHtml(service));
      await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
      await page.emulateMedia({ media: "print" });
      await page.evaluate(() => document.fonts.ready);
      const metrics = await page.evaluate(() =>
        [...document.querySelectorAll(".page")].map((el, index) => {
          const footer = el.querySelector(".footer");
          const body = el.querySelector(".page-body");
          const last = body.lastElementChild;
          const footerTop = footer.getBoundingClientRect().top;
          const lastBottom = last.getBoundingClientRect().bottom;
          const pageTop = el.getBoundingClientRect().top;
          const usable = footerTop - pageTop;
          const empty = Math.max(0, footerTop - lastBottom);
          return {
            page: index + 1,
          overflow: el.scrollHeight - el.clientHeight > 2 || lastBottom > footerTop - 2,
          emptyRatio: usable > 0 ? empty / usable : 1,
            emptyPx: empty,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight
          };
        })
      );
      await page.pdf({
        path: pdfPath,
        printBackground: true,
        preferCSSPageSize: true,
        format: "A4"
      });
      const pages = pdfPageCount(pdfPath);
      const overflowing = metrics.filter((item) => item.overflow);
      const sparse = metrics.filter((item) => item.emptyRatio > MAX_EMPTY_RATIO);
      if (pages !== 2 || overflowing.length || sparse.length) {
        failures.push({ pdfName, pages, overflowing, sparse, metrics });
        console.error(`FAIL ${pdfName}: pages=${pages} overflow=${JSON.stringify(overflowing)} sparse=${JSON.stringify(sparse)}`);
      } else {
        const fill = metrics.map((item) => `p${item.page}:${(item.emptyRatio * 100).toFixed(1)}%`).join(" ");
        console.log(`OK ${pdfName} (2 pages, empty ${fill})`);
      }
    }
  } finally {
    await browser.close();
  }

  if (!process.argv.includes("--keep-html") && existsSync(TMP_DIR)) {
    rmSync(TMP_DIR, { recursive: true, force: true });
  }
  if (failures.length) {
    process.exitCode = 1;
    throw new Error(`${failures.length} checklist PDF(s) failed 2-page / overflow / fill checks`);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
