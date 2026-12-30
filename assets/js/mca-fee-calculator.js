(function (root) {
  "use strict";

  var WHATSAPP = "918209785294";
  var CHECKED_ON = "30 December 2026";

  var AOC4_FORMS = {
    "AOC-4": true,
    "AOC-4 CFS": true,
    "AOC-4 XBRL": true,
    "AOC-4 NBFC (Ind AS)": true,
    "AOC-4 CFS NBFC (Ind AS)": true
  };
  var MGT7_FORMS = { "MGT-7": true, "MGT-7A": true };
  var SECTION_139_FORMS = { "ADT-1": true };
  var HIGHER_FEE_FORMS = { "INC-22": true, "PAS-3": true };

  function parseDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return date;
  }

  function formatDate(date) {
    if (!date) return "";
    var day = String(date.getUTCDate()).padStart(2, "0");
    var month = String(date.getUTCMonth() + 1).padStart(2, "0");
    return day + "/" + month + "/" + date.getUTCFullYear();
  }

  function addDays(date, days) {
    return new Date(date.getTime() + days * 86400000);
  }

  function addCalendarMonths(date, months) {
    var year = date.getUTCFullYear();
    var month = date.getUTCMonth() + months;
    var day = date.getUTCDate();
    var lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(day, lastDay)));
  }

  function daysBetween(from, to) {
    return Math.round((to.getTime() - from.getTime()) / 86400000);
  }

  function fyEndDate(fy) {
    var match = /^(\d{4})-(\d{2})$/.exec(String(fy || ""));
    if (!match) return null;
    var start = Number(match[1]);
    var endShort = Number(match[2]);
    if ((start + 1) % 100 !== endShort) return null;
    return new Date(Date.UTC(start + 1, 2, 31));
  }

  function parseAmount(value) {
    if (value === "" || value === null || value === undefined) return null;
    var amount = Number(value);
    if (!isFinite(amount) || amount < 0) return null;
    return amount;
  }

  function companyNormalFee(entityType, capital) {
    if (entityType === "without_share_capital") return 200;
    var amount = parseAmount(capital);
    if (amount === null) return null;
    if (amount < 100000) return 200;
    if (amount < 500000) return 300;
    if (amount < 2500000) return 400;
    if (amount < 10000000) return 500;
    return 600;
  }

  function llpNormalFee(contribution) {
    var amount = parseAmount(contribution);
    if (amount === null) return null;
    if (amount <= 100000) return 50;
    if (amount <= 500000) return 100;
    if (amount <= 1000000) return 150;
    if (amount <= 2500000) return 200;
    if (amount <= 10000000) return 400;
    return 600;
  }

  function eventDelayMultiple(days, section139, higher) {
    if (days <= 0) return 0;
    if (higher) {
      if (days <= 30) return 3;
      if (days <= 60) return 6;
      if (days <= 90) return 9;
      if (days <= 180) return 15;
      return 18;
    }
    if (section139 && days <= 15) return 1;
    if (days <= 30) return 2;
    if (days <= 60) return 4;
    if (days <= 90) return 6;
    if (days <= 180) return 10;
    return 12;
  }

  function llpDelayAdditional(days, normalFee, smallLlp, form) {
    if (days <= 0) return { additional: 0, note: "Filed on or before the due date." };
    var multiple;
    if (days <= 15) multiple = 1;
    else if (days <= 30) multiple = smallLlp ? 2 : 4;
    else if (days <= 60) multiple = smallLlp ? 4 : 8;
    else if (days <= 90) multiple = smallLlp ? 6 : 12;
    else if (days <= 180) multiple = smallLlp ? 10 : 20;
    else if (days <= 360) multiple = smallLlp ? 15 : 30;
    else multiple = null;

    if (multiple !== null) {
      return {
        additional: multiple * normalFee,
        note: "Additional fee is " + multiple + " time" + (multiple === 1 ? "" : "s") + " the normal fee for this delay band."
      };
    }

    var baseMultiple = smallLlp ? 15 : 30;
    var perDay = smallLlp ? 10 : 20;
    var extraDays = days - 360;
    var additional = baseMultiple * normalFee + perDay * extraDays;
    return {
      additional: additional,
      note: "Beyond 360 days, " + form + " additional fee is " + baseMultiple + " times the normal fee plus Rs " + perDay + " per day for each day after day 360 (" + extraDays + " day" + (extraDays === 1 ? "" : "s") + ")."
    };
  }

  function rupee(amount) {
    return "Rs " + Number(amount).toLocaleString("en-IN");
  }

  function fail(message) {
    return { ok: false, error: message };
  }

  function originalDueDate(input) {
    var form = input.form;
    if (input.dueDate) {
      var direct = parseDate(input.dueDate);
      if (!direct) return { error: "Enter a valid due date." };
      return { date: direct, source: "entered due date" };
    }

    if (AOC4_FORMS[form]) {
      if (input.opc) {
        var fyEnd = parseDate(input.fyEnd) || fyEndDate(input.fy);
        if (!fyEnd) return { error: "Enter the financial-year end date for this OPC." };
        return { date: addDays(fyEnd, 180), source: "180 days from the financial-year end" };
      }
      var agm = parseDate(input.agmDate);
      if (!agm) return { error: "Enter the AGM date, or enter the due date directly." };
      return { date: addDays(agm, 30), source: "30 days from the AGM" };
    }

    if (MGT7_FORMS[form]) {
      var agmReturn = parseDate(input.agmDate);
      if (!agmReturn) return { error: "Enter the AGM date, or enter the due date directly. If no AGM was held, section 92(4) counts 60 days from the date the AGM should have been held." };
      return { date: addDays(agmReturn, 60), source: "60 days from the AGM" };
    }

    if (form === "LLP Form 8" || form === "LLP Form 11") {
      var end = parseDate(input.fyEnd) || fyEndDate(input.fy);
      if (!end) return { error: "Enter the LLP financial-year end, or enter the due date directly." };
      if (form === "LLP Form 11") return { date: addDays(end, 60), source: "60 days from the financial-year end" };
      var sixMonths = addCalendarMonths(end, 6);
      return { date: addDays(sixMonths, 30), source: "30 days after six months from the financial-year end" };
    }

    var eventDate = parseDate(input.eventDate);
    if (!eventDate) return { error: "Enter the event date, or enter the due date directly." };

    var limit = {
      "DIR-12": 30,
      "INC-22": 30,
      "MGT-14": 30,
      "ADT-1": 15,
      "CHG-1": 30,
      "SH-7": 30,
      "PAS-3": input.privatePlacement ? 15 : 30
    }[form];
    if (!limit) return { error: "Enter the due date for this form." };
    return { date: addDays(eventDate, limit), source: limit + " days from the event date" };
  }

  function calculate(input) {
    input = input || {};
    var entityType = String(input.entityType || "");
    var form = String(input.form || "");
    var filingDate = parseDate(input.filingDate);
    if (!entityType || !form) return fail("Select the entity type and the form.");
    if (!filingDate) return fail("Enter the filing date.");
    if ((AOC4_FORMS[form] || MGT7_FORMS[form]) && !String(input.fy || "")) {
      return fail("Select the financial year.");
    }

    if (form === "DIR-3 KYC") {
      var purpose = String(input.kycPurpose || "kyc");
      var fee;
      var explanation;
      if (purpose === "change") {
        fee = 500;
        explanation = "DIR-3 KYC Web filed for a change of mobile number, email or address attracts Rs 500 for that filing.";
      } else if (purpose === "reactivation") {
        fee = 5000;
        explanation = "DIR-3 KYC Web filed to reactivate a DIN deactivated for non-filing of KYC attracts Rs 5,000.";
      } else {
        var due = originalDueDate(input);
        if (due.error) return fail(due.error);
        var late = daysBetween(due.date, filingDate) > 0;
        fee = late ? 5000 : 0;
        explanation = late
          ? "DIR-3 KYC Web filed after the due date (" + formatDate(due.date) + ") attracts Rs 5,000."
          : "DIR-3 KYC Web filed within the due date (" + formatDate(due.date) + ") has a nil fee.";
      }
      return {
        ok: true,
        form: form,
        normalFee: fee,
        daysOfDelay: 0,
        additionalFee: 0,
        totalFee: fee,
        dueDate: "",
        explanation: explanation + " Stamp duty, professional fees and DSC costs are extra. Rules checked on " + CHECKED_ON + "."
      };
    }

    var dueInfo = originalDueDate(input);
    if (dueInfo.error) return fail(dueInfo.error);
    var delay = Math.max(0, daysBetween(dueInfo.date, filingDate));

    if (entityType === "llp") {
      if (form !== "LLP Form 8" && form !== "LLP Form 11") return fail("Select LLP Form 8 or Form 11.");
      var llpFee = llpNormalFee(input.contribution);
      if (llpFee === null) return fail("Enter the LLP contribution.");
      var small = Boolean(input.smallLlp);
      var llpDelay = llpDelayAdditional(delay, llpFee, small, form);
      return {
        ok: true,
        form: form,
        normalFee: llpFee,
        daysOfDelay: delay,
        additionalFee: llpDelay.additional,
        totalFee: llpFee + llpDelay.additional,
        dueDate: formatDate(dueInfo.date),
        explanation: "Normal fee " + rupee(llpFee) + " for this contribution slab. Original due date " + formatDate(dueInfo.date) + " (" + dueInfo.source + "). Delay " + delay + " day" + (delay === 1 ? "" : "s") + ". " + llpDelay.note + " The older Rs 100 per day LLP late fee ended on 1 April 2022. Stamp duty, professional fees and DSC costs are extra."
      };
    }

    var normal = companyNormalFee(entityType, input.capital);
    if (normal === null) return fail("Enter the nominal share capital.");

    if (AOC4_FORMS[form] || MGT7_FORMS[form]) {
      var additional = delay * 100;
      var relaxation = "";
      var fy = String(input.fy || "");
      if (fy === "2025-26" && delay > 0) {
        var relaxedEnd = parseDate("2027-01-31");
        var circular = AOC4_FORMS[form]
          ? "MCA General Circular 07/2026 dated 30 December 2026, in continuation of General Circular 05/2026,"
          : "MCA General Circular 05/2026";
        if (filingDate.getTime() <= relaxedEnd.getTime()) {
          additional = 0;
          relaxation = " " + circular + " allows this FY 2025-26 form to be filed without additional fee up to " + formatDate(relaxedEnd) + ". The normal fee is still payable.";
        } else {
          relaxation = " The form was filed after the " + (AOC4_FORMS[form] ? "General Circular 07/2026" : "General Circular 05/2026") + " date, so the Rs 100 per day additional fee is counted from the original due date, not from the relaxed date.";
        }
      } else if (delay > 0) {
        relaxation = " Additional fee is Rs 100 per day of delay, with no upper cap, counted from the original due date.";
      }
      return {
        ok: true,
        form: form,
        normalFee: normal,
        daysOfDelay: delay,
        additionalFee: additional,
        totalFee: normal + additional,
        dueDate: formatDate(dueInfo.date),
        explanation: "Normal filing fee " + rupee(normal) + ". Original due date " + formatDate(dueInfo.date) + " (" + dueInfo.source + "). Delay " + delay + " day" + (delay === 1 ? "" : "s") + "." + relaxation + " Stamp duty, professional fees and DSC costs are extra."
      };
    }

    if (form === "CHG-1") {
      var created = parseDate(input.eventDate);
      if (!created && !input.dueDate) return fail("Enter the charge creation or modification date.");
      var fromCreation = created ? daysBetween(created, filingDate) : delay + 30;
      if (fromCreation < 0) return fail("The filing date is before the charge date.");
      if (fromCreation > 120) {
        return {
          ok: true,
          form: form,
          blocked: true,
          normalFee: normal,
          daysOfDelay: delay,
          additionalFee: 0,
          totalFee: null,
          dueDate: formatDate(dueInfo.date),
          explanation: "CHG-1 cannot be registered more than 120 days after the charge was created or modified. This calculator does not estimate a fee after that outer limit. Confirm the position on the MCA portal."
        };
      }
      var smallOrOpc = Boolean(input.smallOrOpc);
      var chargeAdditional = 0;
      var chargeNote = "Filed within 30 days of creation or modification, so only the normal fee applies.";
      if (delay > 0) {
        var multiple = smallOrOpc ? 3 : 6;
        chargeAdditional = multiple * normal;
        chargeNote = "Delay of " + delay + " day" + (delay === 1 ? "" : "s") + ": additional fee is " + multiple + " times the normal fee.";
        if (delay > 30) {
          var secured = parseAmount(input.amountSecured);
          if (secured === null) return fail("Enter the amount secured by the charge.");
          var rate = smallOrOpc ? 0.00025 : 0.0005;
          var cap = smallOrOpc ? 100000 : 500000;
          var adValorem = Math.min(cap, Math.round(secured * rate));
          chargeAdditional += adValorem;
          chargeNote += " Because the delay is more than 30 days, an ad valorem fee of " + rupee(adValorem) + " is added.";
        }
      }
      return {
        ok: true,
        form: form,
        normalFee: normal,
        daysOfDelay: delay,
        additionalFee: chargeAdditional,
        totalFee: normal + chargeAdditional,
        dueDate: formatDate(dueInfo.date),
        explanation: "Normal fee " + rupee(normal) + ". Original due date " + formatDate(dueInfo.date) + ". " + chargeNote + " Stamp duty, professional fees and DSC costs are extra."
      };
    }

    if (form === "SH-7" && input.sh7Purpose === "increase") {
      return fail("SH-7 for an increase in authorised capital uses the authorised-capital fee difference, not the ordinary filing-fee slab. That increase fee is not estimated here. Check the MCA portal.");
    }

    var allowed = { "DIR-12": true, "INC-22": true, "PAS-3": true, "MGT-14": true, "ADT-1": true, "SH-7": true };
    if (!allowed[form]) return fail("This form is not included in the calculator.");

    var higher = Boolean(input.higherAdditional) && HIGHER_FEE_FORMS[form];
    var eventMultiple = eventDelayMultiple(delay, Boolean(SECTION_139_FORMS[form]), higher);
    var eventAdditional = eventMultiple * normal;
    var eventNote = delay === 0
      ? "Filed on or before the due date, so no additional fee applies."
      : "Additional fee is " + eventMultiple + " time" + (eventMultiple === 1 ? "" : "s") + " the normal fee" + (higher ? ", using the higher additional-fee column for a repeat belated INC-22 or PAS-3" : "") + ".";

    return {
      ok: true,
      form: form,
      normalFee: normal,
      daysOfDelay: delay,
      additionalFee: eventAdditional,
      totalFee: normal + eventAdditional,
      dueDate: formatDate(dueInfo.date),
      explanation: "Normal filing fee " + rupee(normal) + ". Original due date " + formatDate(dueInfo.date) + " (" + dueInfo.source + "). " + eventNote + " The total is the normal fee plus the additional fee. Stamp duty, professional fees and DSC costs are extra."
    };
  }

  function whatsappUrl(result) {
    var text = "Hi Instant Professionals, I used the MCA Fee Calculator";
    if (result && result.ok && result.form) {
      text += " for " + result.form + ".";
      if (result.totalFee !== null && result.totalFee !== undefined) text += " Estimated government fee: Rs " + result.totalFee + ".";
    } else {
      text += ".";
    }
    text += " Please help with the MCA filing.";
    return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text);
  }

  function bind(doc) {
    var form = doc.getElementById("mca-fee-calculator");
    if (!form) return;
    var resultBox = doc.getElementById("mca-fee-result");
    var status = doc.getElementById("mca-fee-status");

    function value(name) {
      var field = form.elements[name];
      if (!field) return "";
      if (field.type === "checkbox") return field.checked;
      return field.value;
    }

    function syncFields() {
      var entity = value("entityType");
      var selected = value("form");
      form.querySelectorAll("[data-show]").forEach(function (node) {
        var rule = node.getAttribute("data-show");
        var visible = rule.split(",").some(function (token) {
          token = token.trim();
          if (token === "company") return entity === "with_share_capital" || entity === "without_share_capital";
          if (token === "capital") return entity === "with_share_capital";
          if (token === "llp") return entity === "llp";
          if (token.indexOf("form:") === 0) return selected === token.slice(5);
          if (token.indexOf("forms:") === 0) return token.slice(6).split("|").indexOf(selected) !== -1;
          return false;
        });
        node.hidden = !visible;
      });
      var formSelect = form.elements.form;
      Array.prototype.forEach.call(formSelect.options, function (option) {
        if (!option.value) return;
        var group = option.getAttribute("data-entity");
        option.hidden = Boolean(group) && group !== "any" && !(
          (group === "company" && entity !== "llp") ||
          (group === "llp" && entity === "llp") ||
          (group === "kyc" && entity !== "llp")
        );
      });
      if (formSelect.selectedOptions[0] && formSelect.selectedOptions[0].hidden) formSelect.value = "";
    }

    function render() {
      syncFields();
      var result = calculate({
        entityType: value("entityType"),
        form: value("form"),
        capital: value("capital"),
        contribution: value("contribution"),
        fy: value("fy"),
        fyEnd: value("fyEnd"),
        agmDate: value("agmDate"),
        dueDate: value("dueDate"),
        eventDate: value("eventDate"),
        filingDate: value("filingDate"),
        opc: value("opc"),
        smallLlp: value("smallLlp"),
        smallOrOpc: value("smallOrOpc"),
        higherAdditional: value("higherAdditional"),
        privatePlacement: value("privatePlacement"),
        amountSecured: value("amountSecured"),
        sh7Purpose: value("sh7Purpose"),
        kycPurpose: value("kycPurpose")
      });

      if (!result.ok) {
        if (resultBox) resultBox.hidden = true;
        if (status) status.textContent = result.error;
        return result;
      }

      if (status) status.textContent = "";
      if (resultBox) resultBox.hidden = false;
      setText("mca-normal-fee", money(result.normalFee));
      setText("mca-delay-days", String(result.daysOfDelay));
      setText("mca-additional-fee", money(result.additionalFee));
      setText("mca-total-fee", result.totalFee === null ? "Not available" : money(result.totalFee));
      setText("mca-due-date", result.dueDate || "—");
      var explanation = doc.getElementById("mca-fee-explanation");
      if (explanation) explanation.textContent = result.explanation;
      var wa = doc.getElementById("mca-fee-whatsapp");
      if (wa) wa.href = whatsappUrl(result);
      if (typeof root.gtag === "function") {
        root.gtag("event", "calculator_use", {
          calculator_name: "MCA Fee Calculator",
          form_name: result.form,
          page_path: root.location ? root.location.pathname : ""
        });
      }
      return result;
    }

    function money(amount) {
      return "Rs " + Number(amount).toLocaleString("en-IN");
    }

    function setText(id, text) {
      var node = doc.getElementById(id);
      if (node) node.textContent = text;
    }

    form.addEventListener("change", render);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      render();
    });
    syncFields();
  }

  var api = {
    calculate: calculate,
    companyNormalFee: companyNormalFee,
    llpNormalFee: llpNormalFee,
    whatsappUrl: whatsappUrl,
    bind: bind
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ipMcaFeeCalculator = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { bind(document); });
    else bind(document);
  }
})(typeof window !== "undefined" ? window : globalThis);
