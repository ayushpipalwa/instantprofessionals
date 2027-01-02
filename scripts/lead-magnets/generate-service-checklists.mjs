#!/usr/bin/env node
/**
 * Data-driven A4 client document checklist generator.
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

function detailsTable(fields) {
  const rows = fields.map((field) => {
    const label = typeof field === "string" ? field : field.label;
    const hint = typeof field === "string" ? "" : field.hint || "";
    return `<tr><td class="field">${escapeHtml(label)}${hint ? `<div class="hint">${escapeHtml(hint)}</div>` : ""}</td><td class="write"><span class="write-line"></span></td></tr>`;
  }).join("");
  return `<table class="details-table"><thead><tr><th>Detail to be provided</th><th>Write-in</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function documentTables(groups) {
  const body = groups.map((group) => {
    const heading = group.heading
      ? `<tr class="group-row"><td colspan="4">${escapeHtml(group.heading)}</td></tr>`
      : "";
    const rows = (group.rows || []).map((row) => `<tr>
      <td class="tick">☐</td>
      <td class="doc">${escapeHtml(row.document)}</td>
      <td class="notes">${escapeHtml(row.applicable || "")}</td>
      <td class="format">${escapeHtml(row.format || "Self-attested copy / PDF")}</td>
    </tr>`).join("");
    return `${heading}${rows}`;
  }).join("");
  return `<table class="doc-table"><thead><tr><th class="tick">☐</th><th>Document</th><th>Applicable to / Notes</th><th>Format</th></tr></thead><tbody>${body}</tbody></table>`;
}

function officeStrip() {
  return `<div class="office">
    <h2>Office use</h2>
    <div class="office-row">
      <div class="office-line">Received on <span></span></div>
      <div class="office-line">Verified by <span></span></div>
    </div>
    <div class="remarks">
      <div class="office-line">Remarks</div>
      <span class="write-line"></span>
      <span class="write-line"></span>
    </div>
  </div>`;
}

function header(service) {
  return `<div class="topbar">
    <div class="brand">
      <span class="logo-pill"><img src="${LOGO_HREF}" alt="Instant Professionals logo"></span>
      <div class="brand-name">INSTANT PROFESSIONALS<small>${escapeHtml(service.headerLabel || service.shortName)}</small></div>
    </div>
    <span class="kicker">CLIENT DOCUMENT CHECKLIST</span>
  </div>`;
}

function footer(page, total) {
  return `<div class="footer"><span>instantprofessionals.in • WhatsApp +91 82097 85294 • info@instantprofessionals.in</span><span>Page ${page} of ${total}</span></div>`;
}

function disclaimer() {
  return `<p class="disclaimer">Additional documents may be requested depending on the case. Official portals and applicable law prevail.</p>`;
}

function renderHtml(service, layout) {
  const details = service.clientDetails || [];
  const groups = service.documentGroups || [];
  const title = service.title || service.shortName;
  const pages = layout.pages;
  const splitAt = pages === 1 ? groups.length : (layout.splitAt ?? groups.length);
  const page1Details = details;
  const page1Groups = pages === 1 ? groups : groups.slice(0, splitAt);
  const page2Groups = pages === 2 ? groups.slice(splitAt) : [];
  if (pages === 2 && !page2Groups.length) {
    throw new Error(`${service.slug}: page 2 has no document groups`);
  }

  const page1 = `<section class="page">
    ${header(service)}
    <div class="page-body">
      <div class="block">
        <div class="hero">
          <span class="kicker">DOCUMENTS &amp; DETAILS WE NEED FROM YOU</span>
          <h1>${escapeHtml(title)}</h1>
          <p class="sub">Client Document Checklist</p>
        </div>
      </div>
      <div class="block grow">
        <h2>Client / entity details to be provided</h2>
        <p class="hint">Complete every applicable field. Leave a field blank only if it does not apply.</p>
        ${detailsTable(page1Details)}
      </div>
      ${page1Groups.length ? `<div class="block grow"><h2>Documents to be obtained from the client</h2>${documentTables(page1Groups)}</div>` : ""}
      ${pages === 1 ? `<div class="block">${officeStrip()}</div>${disclaimer()}` : ""}
    </div>
    ${footer(1, pages)}
  </section>`;

  const page2 = pages === 2 ? `<section class="page">
    ${header(service)}
    <div class="page-body">
      <div class="block grow">
        <h2>Documents to be obtained from the client</h2>
        <p class="hint">Tick each paper that applies. Provide clear, readable copies unless an original is requested.</p>
        ${documentTables(page2Groups)}
      </div>
      <div class="block">${officeStrip()}</div>
      ${disclaimer()}
    </div>
    ${footer(2, 2)}
  </section>` : "";

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)} | Client Document Checklist | Instant Professionals</title>
  <link rel="stylesheet" href="${CSS_HREF}">
  <style>
    :root {
      --gap: ${layout.gap}px;
      --cell-y: ${layout.cellY}px;
      --doc-y: ${layout.docY ?? 3.5}px;
      --write-h: ${layout.writeH}px;
    }
  </style>
</head>
<body>
  ${page1}
  ${page2}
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

async function fillPages(page) {
  await page.evaluate(() => {
    const pageOverflows = (pageEl) => {
      const footerTop = pageEl.querySelector(".footer").getBoundingClientRect().top;
      const office = pageEl.querySelector(".office");
      const tables = [...pageEl.querySelectorAll("table")];
      if (tables.some((table) => table.getBoundingClientRect().bottom > footerTop - 2)) return true;
      if (office && tables.some((table) => table.getBoundingClientRect().bottom > office.getBoundingClientRect().top - 3)) return true;
      const last = pageEl.querySelector(".disclaimer") || office || tables.at(-1);
      return Boolean(last && last.getBoundingClientRect().bottom > footerTop - 2);
    };

    for (const pageEl of document.querySelectorAll(".page")) {
      const footer = pageEl.querySelector(".footer");
      const details = pageEl.querySelector(".details-table");
      const docs = pageEl.querySelector(".doc-table");
      const target = footer.getBoundingClientRect().top - 8;

      if (details) {
        const rows = [...details.querySelectorAll("tbody tr")];
        const docsBlock = docs ? docs.closest(".block") : null;
        const limit = docsBlock ? docsBlock.getBoundingClientRect().top - 10 : target;
        let extra = limit - details.getBoundingClientRect().bottom;
        if (rows.length && extra > 4) {
          const add = extra / rows.length;
          for (const row of rows) {
            row.style.height = `${Math.max(row.getBoundingClientRect().height + add, 22)}px`;
          }
        }
        extra = limit - details.getBoundingClientRect().bottom;
        if (rows.length && extra < -2) {
          const shrink = Math.abs(extra) / rows.length;
          for (const row of rows) {
            row.style.height = `${Math.max(20, row.getBoundingClientRect().height - shrink)}px`;
          }
        }
      }

      if (docs) {
        const rows = [...docs.querySelectorAll("tbody tr:not(.group-row)")];
        const last = pageEl.querySelector(".disclaimer") || docs;
        let low = 0;
        let high = 18;
        let best = 0;
        for (let i = 0; i < 10; i += 1) {
          const mid = (low + high) / 2;
          for (const row of rows) {
            for (const cell of row.children) {
              cell.style.paddingTop = `${3 + mid}px`;
              cell.style.paddingBottom = `${3 + mid}px`;
            }
          }
          if (pageOverflows(pageEl) || last.getBoundingClientRect().bottom > target) {
            high = mid;
          } else {
            best = mid;
            low = mid;
          }
        }
        for (const row of rows) {
          for (const cell of row.children) {
            cell.style.paddingTop = `${3 + best}px`;
            cell.style.paddingBottom = `${3 + best}px`;
          }
        }
      }
    }
  });
}

async function measure(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll(".page")].map((el, index) => {
      const footer = el.querySelector(".footer");
      const body = el.querySelector(".page-body");
      const contentNodes = [...body.querySelectorAll("table, .office, .disclaimer, .hero, h2")];
      const footerTop = footer.getBoundingClientRect().top;
      const lastBottom = Math.max(...contentNodes.map((node) => node.getBoundingClientRect().bottom));
      const pageTop = el.getBoundingClientRect().top;
      const usable = footerTop - pageTop;
      const empty = Math.max(0, footerTop - lastBottom);
      const overflowInner = [...el.querySelectorAll("table, .office, .hero, .disclaimer")].some(
        (node) => node.getBoundingClientRect().bottom > footerTop - 1
      );
      const office = el.querySelector(".office");
      const table = el.querySelector(".doc-table") || el.querySelector(".details-table");
      const overlap = Boolean(office && table && table.getBoundingClientRect().bottom > office.getBoundingClientRect().top - 3);
      const detailsTable = el.querySelector(".details-table");
      const docsHeading = [...el.querySelectorAll("h2")].find((node) => /Documents to be obtained/.test(node.textContent || ""));
      const detailsOverlap = Boolean(
        detailsTable && docsHeading && detailsTable.getBoundingClientRect().bottom > docsHeading.getBoundingClientRect().top - 2
      );
      return {
        page: index + 1,
        overflow: lastBottom > footerTop - 1 || overflowInner || overlap || detailsOverlap,
        emptyRatio: usable > 0 ? empty / usable : 1,
        emptyPx: empty,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight
      };
    })
  );
}

function chooseLayout(service) {
  const detailCount = (service.clientDetails || []).length;
  const docCount = (service.documentGroups || []).reduce((sum, group) => sum + (group.rows || []).length, 0);
  const groupCount = (service.documentGroups || []).length;
  if (detailCount + docCount + groupCount <= 16) {
    return { pages: 1, gap: 8, cellY: 6, writeH: 24 };
  }
  return { pages: 2, gap: 7, cellY: 5, docY: 3.5, writeH: 22, splitAt: 0 };
}

async function fitLayout(page, service, htmlPath) {
  let layout = chooseLayout(service);
  const groupCount = (service.documentGroups || []).length;
  if (layout.pages === 2) layout.splitAt = 0;
  for (let attempt = 0; attempt < 16; attempt += 1) {
    writeFileSync(htmlPath, renderHtml(service, layout));
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.fonts.ready);
    await fillPages(page);
    const metrics = await measure(page);
    const overflowing = metrics.some((item) => item.overflow);
    const sparse = metrics.some((item) => item.emptyRatio > MAX_EMPTY_RATIO);
    if (!overflowing && !sparse && metrics.length === layout.pages) {
      return { layout, metrics };
    }
    if (overflowing) {
      if (layout.pages === 1) {
        layout = { pages: 2, gap: 7, cellY: 5, docY: 3.5, writeH: 22, splitAt: 0 };
        continue;
      }
      if ((layout.docY ?? 3.5) > 1.6) {
        layout = { ...layout, docY: Math.max(1.6, (layout.docY ?? 3.5) - 0.4), gap: Math.max(4, layout.gap - 1) };
        continue;
      }
      if ((layout.splitAt ?? 0) < 1 && groupCount > 1) {
        layout = { ...layout, splitAt: 1, writeH: Math.max(18, layout.writeH - 0.5) };
        continue;
      }
      layout = {
        ...layout,
        gap: Math.max(3, layout.gap - 1),
        cellY: Math.max(3, layout.cellY - 0.4),
        writeH: Math.max(16, layout.writeH - 1)
      };
      continue;
    }
    layout = {
      ...layout,
      gap: Math.min(12, layout.gap + 0.5),
      cellY: Math.min(8, layout.cellY + 0.4),
      writeH: Math.min(32, layout.writeH + 1)
    };
  }
  writeFileSync(htmlPath, renderHtml(service, layout));
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  await fillPages(page);
  return { layout, metrics: await measure(page) };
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
  const summary = [];
  try {
    const page = await browser.newPage();
    for (const service of services) {
      if (!service.clientDetails || !service.documentGroups) {
        throw new Error(`${service.slug} is missing clientDetails or documentGroups`);
      }
      const htmlPath = join(TMP_DIR, `${service.slug}.html`);
      const pdfName = `Instant-Professionals-${service.slug}-Checklist.pdf`;
      const pdfPath = join(OUT_DIR, pdfName);
      const { layout, metrics } = await fitLayout(page, service, htmlPath);
      await page.pdf({
        path: pdfPath,
        printBackground: true,
        preferCSSPageSize: true,
        format: "A4"
      });
      const pages = pdfPageCount(pdfPath);
      const overflowing = metrics.filter((item) => item.overflow);
      const sparse = metrics.filter((item) => item.emptyRatio > MAX_EMPTY_RATIO);
      const fill = metrics.map((item) => `p${item.page}:${(item.emptyRatio * 100).toFixed(1)}%`).join(" ");
      summary.push({ pdfName, pages, fill, layout });
      if (pages !== layout.pages || overflowing.length || sparse.length) {
        failures.push({ pdfName, pages, overflowing, sparse, metrics, layout });
        console.error(`FAIL ${pdfName}: pages=${pages} overflow=${JSON.stringify(overflowing)} sparse=${JSON.stringify(sparse)}`);
      } else {
        console.log(`OK ${pdfName} (${pages} page${pages === 1 ? "" : "s"}, empty ${fill})`);
      }
    }
  } finally {
    await browser.close();
  }

  writeFileSync(join(HERE, ".generated-summary.json"), JSON.stringify(summary, null, 2));
  if (!process.argv.includes("--keep-html") && existsSync(TMP_DIR)) {
    rmSync(TMP_DIR, { recursive: true, force: true });
  }
  if (failures.length) {
    process.exitCode = 1;
    throw new Error(`${failures.length} checklist PDF(s) failed page / overflow / fill checks`);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
