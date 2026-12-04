(function () {
  "use strict";
  if (typeof document === "undefined") return;

  function normalise(value) {
    return String(value || "").toLocaleLowerCase("en-IN").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  function initialiseDirectory() {
    const input = document.querySelector("[data-service-search]");
    const status = document.querySelector("[data-filter-status]");
    const empty = document.querySelector("[data-empty-state]");
    const groups = Array.from(document.querySelectorAll("[data-service-group]"));
    if (!input || !groups.length) return;

    function filter() {
      const query = normalise(input.value);
      const terms = query.split(" ").filter(Boolean);
      let visibleCount = 0;

      groups.forEach(function (group) {
        let groupCount = 0;
        group.querySelectorAll("[data-service-link]").forEach(function (link) {
          const searchable = normalise(link.textContent + " " + (link.dataset.keywords || ""));
          const matches = terms.every(function (term) { return searchable.includes(term); });
          link.hidden = !matches;
          if (matches) {
            visibleCount += 1;
            groupCount += 1;
          }
        });
        group.hidden = groupCount === 0;
      });

      if (status) status.textContent = visibleCount + (visibleCount === 1 ? " service" : " services");
      if (empty) empty.hidden = visibleCount !== 0;
    }

    input.addEventListener("input", filter);
    filter();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialiseDirectory);
  } else {
    initialiseDirectory();
  }
})();
