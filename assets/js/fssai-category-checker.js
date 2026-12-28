(function (root) {
  "use strict";

  var WHATSAPP = "918209785294";

  var CENTRAL_ALWAYS = {
    importer: "Importers need a Central Licence regardless of turnover.",
    ecommerce: "E-commerce food businesses need a Central Licence regardless of turnover.",
    exporter: "Trader/merchant exporters and specified export manufacturers need a Central Licence regardless of turnover.",
    specialised: "Proprietary food, nutraceuticals, Ayurveda Aahara, non-specified food and radiation processing need a Central Licence regardless of turnover.",
    airport: "Food businesses at airports or seaports need a Central Licence regardless of turnover.",
    central_govt: "Food business activities at Central Government agency premises generally need a Central Licence regardless of turnover."
  };

  function recommend(input) {
    var turnover = String((input && input.turnover) || "");
    var activity = String((input && input.activity) || "");
    var multiState = Boolean(input && input.multiState);
    var hotelStars = String((input && input.hotelStars) || "");

    if (!turnover || !activity) {
      return {
        ok: false,
        category: "",
        title: "Complete the checker",
        explanation: "Select an annual turnover band and a food-business activity to see a recommended FSSAI category."
      };
    }

    if (multiState) {
      return result(
        "Central Licence",
        "Head Office / multi-state operations",
        "Food businesses operating in two or more States or Union Territories declare a Head Office or Registered Office and need a Central Licence for that office, regardless of turnover. Confirm each premises on FoSCoS."
      );
    }

    if (CENTRAL_ALWAYS[activity]) {
      return result("Central Licence", labelFor(activity), CENTRAL_ALWAYS[activity] + " Confirm the Kind of Business on FoSCoS before applying.");
    }

    if (activity === "caterer") {
      if (turnover === "above_50") {
        return result("Central Licence", "Caterer", "FoSCoS lists a Central Licence for caterers with annual turnover above ₹50 crore.");
      }
      return result("State Licence", "Caterer", "FoSCoS lists a State Licence for caterers with annual turnover up to ₹50 crore, including businesses below ₹1.5 crore. Confirm the Kind of Business on FoSCoS.");
    }

    if (activity === "hawker") {
      if (turnover === "upto_1_5") {
        return result("Basic Registration", "Hawker or petty snack/tea shop", "Hawkers and petty retailers of snacks or tea with turnover up to ₹1.5 crore typically use Basic Registration. Confirm the exact Kind of Business on FoSCoS.");
      }
      return result("Confirm on FoSCoS", "Hawker or petty snack/tea shop", "Hawker and petty-retailer categories are listed for turnover up to ₹1.5 crore. A higher turnover usually means a different Kind of Business and licence route. Check FoSCoS before applying.");
    }

    if (activity === "hotel") {
      if (hotelStars === "five_plus") {
        return result("Central Licence", "Hotel — five star and above", "FoSCoS lists a Central Licence for hotels rated five star and above.");
      }
      if (turnover === "upto_1_5") {
        return result("Basic Registration", "Hotel", "A hotel with annual turnover up to ₹1.5 crore typically uses Basic Registration, unless a higher star-rating rule applies. Confirm the star rating and Kind of Business on FoSCoS.");
      }
      if (hotelStars === "upto_four" || !hotelStars) {
        return result("State Licence", "Hotel — up to four star", "FoSCoS lists a State Licence for hotels up to four star. Five-star and above hotels need a Central Licence. Confirm the rating on FoSCoS.");
      }
    }

    if (turnover === "upto_1_5") {
      return result("Basic Registration", labelFor(activity), "From 1 April 2026, Basic Registration generally applies where annual turnover is up to ₹1.5 crore, unless the activity itself requires a State or Central Licence.");
    }
    if (turnover === "1_5_to_50") {
      return result("State Licence", labelFor(activity), "From 1 April 2026, a State Licence generally applies where annual turnover is above ₹1.5 crore and up to ₹50 crore, unless the activity itself requires a Central Licence.");
    }
    if (turnover === "above_50") {
      return result("Central Licence", labelFor(activity), "From 1 April 2026, a Central Licence generally applies where annual turnover is above ₹50 crore. Some activities need a Central Licence even below that band.");
    }

    return {
      ok: false,
      category: "",
      title: "Complete the checker",
      explanation: "Select a valid turnover band and activity."
    };
  }

  function result(category, activityLabel, explanation) {
    return {
      ok: true,
      category: category,
      title: category,
      activityLabel: activityLabel,
      explanation: explanation
    };
  }

  function labelFor(activity) {
    var labels = {
      restaurant: "Restaurant or similar food service",
      retail: "Retail, wholesale, storage, distribution or transport",
      manufacturing: "General manufacturing or processing",
      dairy: "Dairy, oil, meat or fish processing",
      caterer: "Caterer",
      hotel: "Hotel",
      hawker: "Hawker or petty snack/tea shop",
      importer: "Importer",
      ecommerce: "E-commerce",
      exporter: "Exporter",
      specialised: "Specialised product category",
      airport: "Airport or seaport premises",
      central_govt: "Central Government agency premises",
      other: "Other or mixed activity"
    };
    return labels[activity] || "Selected activity";
  }

  function whatsappUrl(recommendation, input) {
    var text = [
      "Hi Instant Professionals, I used the FSSAI Category Checker.",
      "Turnover band: " + ((input && input.turnoverLabel) || "not stated") + ".",
      "Activity: " + ((recommendation && recommendation.activityLabel) || "not stated") + ".",
      "Multi-state operations: " + (input && input.multiState ? "Yes" : "No") + ".",
      "Suggested category: " + ((recommendation && recommendation.category) || "please review") + ".",
      "Please confirm the FoSCoS category, documents and fees."
    ].join(" ");
    return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text);
  }

  function bind(doc) {
    var form = doc.getElementById("fssai-category-checker");
    if (!form) return;
    var resultBox = doc.getElementById("fssai-checker-result");
    var titleEl = doc.getElementById("fssai-checker-title");
    var textEl = doc.getElementById("fssai-checker-explanation");
    var cta = doc.getElementById("fssai-checker-whatsapp");
    var hotelWrap = doc.getElementById("fssai-hotel-stars-wrap");
    var activity = form.querySelector('[name="activity"]');

    function currentInput() {
      var turnoverField = form.querySelector('[name="turnover"]:checked') || form.querySelector('[name="turnover"]');
      var activityField = form.querySelector('[name="activity"]');
      var multi = form.querySelector('[name="multiState"]');
      var stars = form.querySelector('[name="hotelStars"]');
      var turnoverValue = turnoverField ? turnoverField.value : "";
      var turnoverLabel = "";
      if (turnoverField && turnoverField.options) {
        turnoverLabel = turnoverField.options[turnoverField.selectedIndex].text;
      } else if (turnoverField && turnoverField.parentNode) {
        turnoverLabel = (turnoverField.parentNode.textContent || "").trim();
      }
      return {
        turnover: turnoverValue,
        turnoverLabel: turnoverLabel,
        activity: activityField ? activityField.value : "",
        multiState: Boolean(multi && multi.checked),
        hotelStars: stars ? stars.value : ""
      };
    }

    function render() {
      var input = currentInput();
      if (hotelWrap) hotelWrap.hidden = input.activity !== "hotel";
      var recommendation = recommend(input);
      if (!resultBox) return;
      resultBox.hidden = !recommendation.ok;
      if (!recommendation.ok) return;
      if (titleEl) titleEl.textContent = recommendation.title;
      if (textEl) textEl.textContent = recommendation.explanation + " This checker is a planning aid. FoSCoS eligibility and the competent authority prevail.";
      if (cta) {
        cta.href = whatsappUrl(recommendation, input);
        cta.hidden = false;
      }
    }

    form.addEventListener("change", render);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      render();
    });
    if (activity) activity.addEventListener("change", render);
    render();
  }

  var api = { recommend: recommend, whatsappUrl: whatsappUrl, bind: bind };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ipFssaiCategoryChecker = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { bind(document); });
    else bind(document);
  }
})(typeof window !== "undefined" ? window : globalThis);
