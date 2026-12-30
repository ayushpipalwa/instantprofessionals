#!/usr/bin/env node
"use strict";

const path = require("path");
const { chromium } = require(path.join(__dirname, "../live-checks/node_modules/playwright"));

const SRC = path.join(__dirname, "company-llp-registration-questionnaire.html");
const A4_WIDTH_PT = 594.96;
const A4_HEIGHT_PT = 841.92;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    args: ["--disable-gpu", "--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 900, height: 4600 },
      deviceScaleFactor: 1,
    });
    await page.emulateMedia({ media: "print" });
    await page.goto("file://" + SRC, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts && document.fonts.ready);

    const measured = await page.evaluate(({ a4w, a4h }) => {
      const pages = [...document.querySelectorAll("section.page")];
      if (pages.length !== 4) {
        throw new Error("Expected 4 HTML pages, got " + pages.length);
      }
      const fields = [];
      const names = new Set();
      pages.forEach((pageEl, pageIndex) => {
        const pageBox = pageEl.getBoundingClientRect();
        const sx = a4w / pageBox.width;
        const sy = a4h / pageBox.height;
        pageEl.querySelectorAll("[data-field], [data-check]").forEach((el) => {
          const name = el.getAttribute("data-field") || el.getAttribute("data-check");
          if (!name) return;
          if (names.has(name)) {
            throw new Error("Duplicate field name: " + name);
          }
          names.add(name);
          const box = el.getBoundingClientRect();
          const kind = el.hasAttribute("data-check") ? "checkbox" : "text";
          const multiline = el.getAttribute("data-multiline") === "true";
          const role = el.classList.contains("line") || el.classList.contains("blank")
            ? "underline"
            : el.classList.contains("lines")
              ? "lines"
              : el.classList.contains("box")
                ? "box"
                : el.classList.contains("write")
                  ? "cell"
                  : "other";
          fields.push({
            name,
            kind,
            role,
            page: pageIndex,
            multiline,
            x: (box.left - pageBox.left) * sx,
            y: a4h - (box.bottom - pageBox.top) * sy,
            w: box.width * sx,
            h: box.height * sy,
          });
        });
      });
      return fields;
    }, { a4w: A4_WIDTH_PT, a4h: A4_HEIGHT_PT });

    if (!measured.length) {
      throw new Error("No questionnaire fields were measured.");
    }
    process.stdout.write(JSON.stringify(measured));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
