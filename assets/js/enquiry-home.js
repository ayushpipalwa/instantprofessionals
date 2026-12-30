(function () {
  "use strict";

  const WHATSAPP_NUMBER = "918209785294";

  function track(name, parameters) {
    if (["instantprofessionals.in", "www.instantprofessionals.in"].includes(window.location.hostname) && typeof window.gtag === "function") {
      const next = Object.assign({}, parameters || {});
      next.page_path = window.location.pathname;
      if (next.service_name && !next.service) next.service = next.service_name;
      try { window.gtag("event", name, next); } catch (_) { /* Analytics must never block a submission or its receipt. */ }
    }
  }

  function serviceName(values) {
    return [values.service || "General enquiry", values.package].filter(Boolean).join(" — ").slice(0, 120);
  }

  function formValues(form) {
    const data = new FormData(form);
    // Ignore browser autofill in the spam trap, never a scripted value.
    const trap = form.querySelector('[name="website"]');
    if (trap && trap.matches && window.CSS?.supports?.("selector(:autofill)") && trap.matches(":autofill")) {
      data.set("website", "");
    }
    return {
      service: data.get("service") || form.getAttribute("data-service") || "General enquiry",
      package: data.get("package"),
      name: data.get("name"),
      phone: data.get("phone"),
      email: data.get("email"),
      preferredContact: data.get("preferredContact") || "No preference",
      message: data.get("message"),
      consent: data.get("consent") ? "Yes" : "No",
      sourcePage: window.location.origin + window.location.pathname,
      website: data.get("website")
    };
  }

  function setStatus(form, message, state) {
    const status = form.querySelector(".ip-form-status");
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state || "";
  }

  function setSubmitting(form, submitting) {
    form.setAttribute("aria-busy", String(submitting));
    form.querySelectorAll("button, input, select, textarea").forEach(function (field) {
      field.disabled = submitting;
    });
  }

  function clearContactValidity(form) {
    ["email", "phone"].forEach(function (name) {
      const field = form.querySelector('[name="' + name + '"]');
      if (field) field.setCustomValidity("");
    });
  }

  function validateContact(form, values) {
    clearContactValidity(form);
    const email = form.querySelector('[name="email"]');
    const phone = form.querySelector('[name="phone"]');
    const emailValue = String(values.email || "").trim();
    const phoneValue = String(values.phone || "").trim();

    if (!phoneValue) {
      if (phone) {
        phone.setCustomValidity("Provide a mobile / WhatsApp number.");
        phone.focus();
      }
      form.reportValidity();
      setStatus(form, "Provide a mobile / WhatsApp number so we can respond.", "error");
      return false;
    }
    if (phoneValue) {
      const digits = phoneValue.replace(/[\s().-]/g, "");
      if (!/^\+?\d{7,15}$/.test(digits)) {
        phone.setCustomValidity("Enter a valid phone number with 7 to 15 digits.");
        phone.focus();
        form.reportValidity();
        setStatus(form, "Enter a valid phone number with 7 to 15 digits.", "error");
        return false;
      }
    }
    if (values.preferredContact === "Email" && !emailValue) {
      email.setCustomValidity("Enter an email address or change the preferred contact method.");
      email.focus();
      form.reportValidity();
      return false;
    }
    if ((values.preferredContact === "Phone" || values.preferredContact === "WhatsApp") && !phoneValue) {
      phone.setCustomValidity("Enter a mobile number or change the preferred contact method.");
      phone.focus();
      form.reportValidity();
      return false;
    }
    return true;
  }

  function validSheetEndpoint(endpoint) {
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(String(endpoint || "").trim());
  }

  function sheetPayload(values) {
    const payload = new URLSearchParams();
    payload.set("name", String(values.name || "").trim());
    payload.set("email", String(values.email || "").trim());
    payload.set("phone", String(values.phone || "").trim());
    payload.set("preferredContact", String(values.preferredContact || "No preference").trim());
    payload.set("service", serviceName(values));
    payload.set("message", String(values.message || "").trim());
    payload.set("consent", values.consent);
    payload.set("sourcePage", values.sourcePage);
    payload.set("website", String(values.website || ""));
    return payload;
  }

  function whatsappUrl(values) {
    const message = [
      "Hello, I would like assistance from Instant Professionals.",
      "",
      "Service: " + serviceName(values),
      "Name: " + (values.name || ""),
      "Phone: " + (values.phone || "Not provided"),
      "Email: " + (values.email || "Not provided"),
      "Preferred contact: " + (values.preferredContact || "No preference"),
      "Message: " + (values.message || "Please contact me with the next steps.")
    ].join("\n");
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  }

  async function submitOnline(form) {
    if (form.getAttribute("aria-busy") === "true") return;
    clearContactValidity(form);
    if (!form.checkValidity()) {
      form.reportValidity();
      setStatus(form, "Please complete the required fields.", "error");
      return;
    }
    const values = formValues(form);
    if (!validateContact(form, values)) return;
    const endpoint = form.getAttribute("data-sheet-endpoint") || "";
    if (!validSheetEndpoint(endpoint)) {
      setStatus(form, "Online submission is awaiting final activation. Please use WhatsApp for now.", "error");
      return;
    }

    setSubmitting(form, true);
    setStatus(form, "Submitting your enquiry securely…", "progress");
    track("enquiry_submit_attempt", { lead_method: "website_form", service_name: serviceName(values), page_location: window.location.origin + window.location.pathname });
    const controller = new AbortController();
    const timeout = window.setTimeout(function () { controller.abort(); }, 180000);
    // The receiver can commit and forward to CRM before its HTTP reply arrives.
    const waiting = window.setTimeout(function () {
      setStatus(form, "Still waiting for your reference. Keep this page open and please do not submit again.", "progress");
    }, 12000);
    let failure = "network";
    try {
      const response = await fetch(endpoint, { method: "POST", mode: "cors", body: sheetPayload(values), keepalive: true, signal: controller.signal });
      failure = response.ok ? "invalid_response" : "http";
      if (!response.ok) throw new Error("Enquiry HTTP failure");
      const result = await response.json();
      failure = result && result.success === false ? "rejected" : "missing_receipt";
      if (!result || result.success !== true || ((typeof result.enquiryId !== "string" || !result.enquiryId.trim()) && result.duplicate !== true)) {
        throw new Error("Enquiry was not acknowledged.");
      }
      if (result.duplicate) track("enquiry_submit_duplicate", { lead_method: "website_form", service_name: serviceName(values), page_location: window.location.origin + window.location.pathname });
      else if (window.ipClaimLead?.(result, values)) track("generate_lead", {
        transport_type: "beacon",
        lead_method: "website_form",
        service_name: serviceName(values),
        page_location: window.location.origin + window.location.pathname
      });
      clearContactValidity(form);
      setStatus(form, "Thank you. Your enquiry has been recorded." +
        (result.enquiryId ? " Reference: " + result.enquiryId : "") + " Our team will contact you shortly.", "success");
    } catch (error) {
      track("enquiry_submit_error", { lead_method: "website_form", service_name: serviceName(values), page_location: window.location.origin + window.location.pathname, error_type: controller.signal.aborted ? "timeout" : failure });
      const reason = controller.signal.aborted ? "The reply took too long." :
        failure === "network" ? "The connection was interrupted." :
        failure === "rejected" ? "The enquiry service rejected the request." :
        "The enquiry service did not return a receipt.";
      const next = failure === "rejected" ? "Your details are still here. Retry or continue on WhatsApp." :
        "Your details are still here. The request may already be saved. Please check with us on WhatsApp before submitting again.";
      setStatus(form, reason + " We could not confirm your enquiry was recorded. " + next, "error");
    } finally {
      window.clearTimeout(waiting);
      window.clearTimeout(timeout);
      setSubmitting(form, false);
    }
  }

  function continueOnWhatsApp(form) {
    if (form.getAttribute("aria-busy") === "true") return;
    clearContactValidity(form);
    if (!form.checkValidity()) {
      form.reportValidity();
      setStatus(form, "Please complete the required fields before continuing.", "error");
      return;
    }
    const values = formValues(form);
    if (!validateContact(form, values)) return;
    const url = whatsappUrl(values);
    track("enquiry_handoff", { lead_method: "whatsapp", service_name: serviceName(values), page_location: window.location.origin + window.location.pathname });
    track("whatsapp_click", { link_url: "https://wa.me/" + WHATSAPP_NUMBER, service_name: serviceName(values), page_location: window.location.origin + window.location.pathname });
    setStatus(form, "Review and send your enquiry in WhatsApp. If it did not open, allow pop-ups and try again.", "progress");
    // noopener returns null even when the new tab opens; do not also navigate this page.
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function bindAnalyticsLinks() {
    document.addEventListener("click", function (event) {
      const link = event.target.closest("a[href]");
      if (!link) return;
      const href = String(link.getAttribute("href") || "");
      if (/^(?:https?:\/\/)?(?:api\.)?wa\.me\//i.test(href) || /whatsapp\.com/i.test(href)) {
        track("whatsapp_click", { service_name: "General enquiry",
          link_url: link.href.split(/[?#]/)[0], page_location: window.location.origin + window.location.pathname,
          cta_context: ((link.hasAttribute && link.hasAttribute("data-cta") && link.getAttribute("data-cta")) || (link.classList && link.classList.contains("ip-whatsapp") ? "floating_button" : (typeof link.closest === "function" && link.closest("footer") ? "footer" : "link"))) });
      } else if (/^tel:/i.test(href)) {
        track("phone_click", { page_location: window.location.origin + window.location.pathname, cta_context: (typeof link.closest === "function" && link.closest("footer") ? "footer" : "link") });
      } else if (link.hasAttribute("data-enquiry-cta")) {
        track("enquiry_cta_click", {
          service_name: link.getAttribute("data-service") || "General enquiry",
          page_location: window.location.origin + window.location.pathname
        });
      } else if (/^mailto:/i.test(href)) {
        track("email_click", { page_location: window.location.origin + window.location.pathname });
      }
    });
  }

  function trackHandoverArrival() {
    if (!["instantprofessionals.in", "www.instantprofessionals.in"].includes(window.location.hostname) ||
        !["/", "/index.html"].includes(window.location.pathname) || typeof window.gtag !== "function") return;
    try {
      const key = "ip.handoverEnquiryArrival";
      const stored = window.sessionStorage.getItem(key);
      window.sessionStorage.removeItem(key);
      const age = Date.now() - Number(stored);
      if (window.location.hash !== "#contact" || !stored || !Number.isFinite(age) || age < 0 || age > 30000) return;
      track("enquiry_cta_click", {
        service_name: "General enquiry",
        page_location: window.location.origin + "/compliance-handover-checklist.html"
      });
    } catch (_) {
      // Storage restrictions must not block contact-form initialisation.
    }
  }

  function trackOnlineCaArrival() {
    if (!["instantprofessionals.in", "www.instantprofessionals.in"].includes(window.location.hostname) ||
        !["/", "/index.html"].includes(window.location.pathname) || typeof window.gtag !== "function") return;
    try {
      const key = "ip.onlineCaEnquiryArrival";
      const stored = window.sessionStorage.getItem(key);
      window.sessionStorage.removeItem(key);
      const age = Date.now() - Number(stored);
      if (window.location.hash !== "#contact" || !stored || !Number.isFinite(age) || age < 0 || age > 30000) return;
      track("enquiry_cta_click", {
        service_name: "Online CA Services",
        page_location: window.location.origin + "/online-ca-services.html"
      });
    } catch (_) {
      // Storage restrictions must not block contact-form initialisation.
    }
  }

  function trackDirectoryArrival() {
    if (!["instantprofessionals.in", "www.instantprofessionals.in"].includes(window.location.hostname) ||
        !["/", "/index.html"].includes(window.location.pathname) || typeof window.gtag !== "function") return;
    try {
      const key = "ip.directoryEnquiryArrival";
      const stored = window.sessionStorage.getItem(key);
      window.sessionStorage.removeItem(key);
      const age = Date.now() - Number(stored);
      if (window.location.hash !== "#contact" || !stored || !Number.isFinite(age) || age < 0 || age > 30000) return;
      track("enquiry_cta_click", {
        service_name: "General enquiry",
        page_location: window.location.origin + "/services.html"
      });
    } catch (_) {
      // Storage restrictions must not block contact-form initialisation.
    }
  }

  function initialise() {
    trackDirectoryArrival();
    trackHandoverArrival();
    trackOnlineCaArrival();
    bindAnalyticsLinks();
    document.querySelectorAll(".ip-enquiry-form").forEach(function (form) {
      const context = {
        service_name: "General enquiry",
        page_location: window.location.origin + window.location.pathname
      };
      form.addEventListener("input", function () {
        track("enquiry_form_start", context);
      }, { once: true });
      // Native validation can block submit and report several fields in one pass.
      form.addEventListener("invalid", function () {
        track("enquiry_form_invalid", context);
      }, { capture: true, once: true });
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        submitOnline(form);
      });
      const whatsappButton = form.querySelector("[data-whatsapp-submit]");
      if (whatsappButton) whatsappButton.addEventListener("click", function () { continueOnWhatsApp(form); });
      const preferredContact = form.querySelector('[name="preferredContact"]');
      if (preferredContact) preferredContact.addEventListener("change", function () { clearContactValidity(form); });
      ["email", "phone"].forEach(function (name) {
        const field = form.querySelector('[name="' + name + '"]');
        if (field) field.addEventListener("input", function () { clearContactValidity(form); });
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialise, { once: true });
  else initialise();
})();
