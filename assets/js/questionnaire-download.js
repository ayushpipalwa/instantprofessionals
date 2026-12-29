(function () {
  "use strict";

  var FILE_NAME = "Instant-Professionals-Company-LLP-Registration-Questionnaire.pdf";
  var SERVICE = "Company/LLP Registration Questionnaire PDF";

  function track(link) {
    if (!["instantprofessionals.in", "www.instantprofessionals.in"].includes(window.location.hostname) || typeof window.gtag !== "function") return;
    try {
      window.gtag("event", "file_download", {
        file_name: link.getAttribute("download") || FILE_NAME,
        file_extension: "pdf",
        link_url: new URL(link.getAttribute("href"), window.location.href).href.split(/[?#]/)[0],
        page_path: window.location.pathname,
        page_location: window.location.origin + window.location.pathname,
        service_name: SERVICE,
        service: SERVICE
      });
    } catch (_) { /* Analytics must never block the download. */ }
  }

  function initialise() {
    document.querySelectorAll("a[data-questionnaire-download]").forEach(function (link) {
      link.addEventListener("click", function () { track(link); });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialise, { once: true });
  else initialise();
})();
