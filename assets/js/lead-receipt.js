(function () {
  "use strict";
  const seen = new Set();
  // Store only opaque receipt IDs. Never send contact data or IDs to Analytics.
  window.ipClaimLead = function (result, values) {
    const id = result.enquiryId;
    if (result.success !== true || result.duplicate || result.qa || result.test ||
        typeof id !== "string" || !id.trim() || values.website ||
        /^\s*(?:\[QA\]|QA\b|test enquiry\b)/i.test(values.name || "") ||
        /^\s*(?:\[QA\]|QA\b|test enquiry\b)/i.test(values.message || "") ||
        /\.invalid\s*$/i.test(values.email || "") ||
        typeof window.gtag !== "function") return false;
    const key = "ip.lead." + id.trim();
    if (seen.has(key)) return false;
    try {
      if (window.sessionStorage.getItem(key)) return false;
      window.sessionStorage.setItem(key, "1");
    } catch (_) { /* Private browsing can limit storage. */ }
    seen.add(key);
    return true;
  };
})();
