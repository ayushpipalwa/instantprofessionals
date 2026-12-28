(function () {
  "use strict";

  var ENDPOINT = "https://script.google.com/macros/s/AKfycbz4w4cEHShwikt7X_1cC5vA0dWllEUhcS7uG3T1Qmal4ReE47myRe9BpbK_2Q5lDPg/exec";
  var SERVICE = "Q1 2027 Compliance Calendar PDF";
  var PDF_PATH = "../assets/downloads/Instant-Professionals-Q1-2027-Compliance-Calendar.pdf";
  var PDF_NAME = "Instant-Professionals-Q1-2027-Compliance-Calendar.pdf";
  var TIMEOUT_MS = 8000;

  function track(name, parameters) {
    if (!["instantprofessionals.in", "www.instantprofessionals.in"].includes(window.location.hostname) || typeof window.gtag !== "function") return;
    var next = Object.assign({}, parameters || {});
    next.page_path = window.location.pathname;
    if (next.service_name && !next.service) next.service = next.service_name;
    try { window.gtag("event", name, next); } catch (_) { /* Analytics must never block the download. */ }
  }

  function setStatus(form, message, state) {
    var status = form.querySelector(".ip-form-status");
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state || "";
  }

  function digits(value) {
    return String(value || "").replace(/[\s().-]/g, "");
  }

  function validPhone(value) {
    return /^\+?\d{7,15}$/.test(digits(value));
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }

  function pdfUrl() {
    return new URL(PDF_PATH, window.location.href).href;
  }

  function unlock(form) {
    var panel = form.parentNode.querySelector("[data-calendar-unlock]");
    var link = form.parentNode.querySelector("[data-calendar-download]");
    if (panel) panel.hidden = false;
    if (link) {
      link.hidden = false;
      link.setAttribute("href", pdfUrl());
    }
    triggerDownload();
  }

  function triggerDownload() {
    var anchor = document.createElement("a");
    anchor.href = pdfUrl();
    anchor.download = PDF_NAME;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  function payload(values) {
    var data = new FormData();
    data.set("name", values.name);
    data.set("email", values.email);
    data.set("phone", values.phone);
    data.set("preferredContact", values.preferredContact);
    data.set("service", SERVICE);
    data.set("message", values.message);
    data.set("consent", "Yes");
    data.set("sourcePage", window.location.href);
    data.set("website", values.website);
    return data;
  }

  function readValues(form) {
    var data = new FormData(form);
    var phone = String(data.get("phone") || "").trim();
    var email = String(data.get("email") || "").trim();
    return {
      name: String(data.get("name") || "").trim(),
      phone: phone,
      email: email,
      preferredContact: phone ? "WhatsApp" : "Email",
      message: "Lead magnet download: " + SERVICE + ". Source: " + window.location.pathname,
      website: String(data.get("website") || "").trim(),
      consent: Boolean(data.get("consent"))
    };
  }

  function validate(form, values) {
    if (!values.name) {
      setStatus(form, "Enter your name.", "error");
      form.querySelector('[name="name"]').focus();
      return false;
    }
    if (!values.phone && !values.email) {
      setStatus(form, "Enter a WhatsApp/mobile number or an email address.", "error");
      form.querySelector('[name="phone"]').focus();
      return false;
    }
    if (values.phone && !validPhone(values.phone)) {
      setStatus(form, "Enter a valid WhatsApp/mobile number with 7 to 15 digits.", "error");
      form.querySelector('[name="phone"]').focus();
      return false;
    }
    if (values.email && !validEmail(values.email)) {
      setStatus(form, "Enter a valid email address.", "error");
      form.querySelector('[name="email"]').focus();
      return false;
    }
    if (!values.consent) {
      setStatus(form, "Please confirm consent so we can share the calendar and contact you about it.", "error");
      form.querySelector('[name="consent"]').focus();
      return false;
    }
    return true;
  }

  async function submitLead(form) {
    if (form.getAttribute("aria-busy") === "true") return;
    var values = readValues(form);
    if (!validate(form, values)) return;
    if (values.website) {
      unlock(form);
      setStatus(form, "Your download is ready.", "success");
      return;
    }

    form.setAttribute("aria-busy", "true");
    unlock(form);
    setStatus(form, "Your download has started. If it did not, use the download link below.", "progress");
    track("enquiry_submit_attempt", {
      lead_method: "website_form",
      service_name: SERVICE,
      page_location: window.location.origin + window.location.pathname
    });

    var controller = new AbortController();
    var timer = window.setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
    try {
      var response = await fetch(form.getAttribute("data-sheet-endpoint") || ENDPOINT, {
        method: "POST",
        mode: "cors",
        body: payload(values),
        keepalive: true,
        signal: controller.signal
      });
      if (!response.ok) throw new Error("http");
      var result = await response.json();
      if (!result || result.success !== true || (!result.enquiryId && result.duplicate !== true)) {
        throw new Error("unacknowledged");
      }
      if (result.duplicate) {
        track("enquiry_submit_duplicate", {
          lead_method: "website_form",
          service_name: SERVICE,
          page_location: window.location.origin + window.location.pathname
        });
      } else {
        track("generate_lead", {
          lead_method: "website_form",
          service_name: SERVICE,
          page_location: window.location.origin + window.location.pathname
        });
      }
      setStatus(form, "Thank you. The calendar download is ready, and your request has been recorded.", "success");
    } catch (_) {
      track("enquiry_submit_error", {
        lead_method: "website_form",
        service_name: SERVICE,
        page_location: window.location.origin + window.location.pathname
      });
      setStatus(form, "The calendar is unlocked. The enquiry service was slow or offline, so please keep the download link below. You can also WhatsApp us if you want a filing checklist.", "success");
    } finally {
      window.clearTimeout(timer);
      form.setAttribute("aria-busy", "false");
    }
  }

  function initialise() {
    document.querySelectorAll("form.ip-lead-magnet-form").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        submitLead(form);
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialise, { once: true });
  else initialise();
})();
