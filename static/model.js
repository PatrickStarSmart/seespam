(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);
  let healthData = null;
  const t = key => window.seespamI18n.t(key);

  function displayValue(value) {
    if (value === null || value === undefined || value === "") return t("modelUnavailable");
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  function render() {
    if (!healthData) return;
    const metadata = healthData.metadata || {};
    $("#model-version").textContent = displayValue(healthData.version || metadata.version);
    $("#model-date").textContent = displayValue(metadata.date);
    const parameters = metadata.parameters || {};
    const parameterValues = Array.isArray(parameters.values)
      ? parameters.values.join(", ")
      : displayValue(parameters.values);
    $("#model-parameters").textContent = parameters.description
      ? `${parameterValues} — ${parameters.description}`
      : `${parameterValues} (${t("parameterDefinitionUnavailable")})`;
    $("#model-data").textContent = displayValue(metadata.data);
    $("#model-metrics").textContent = displayValue(metadata.metrics);
    const thresholds = healthData.thresholds || metadata.thresholds;
    $("#model-thresholds").textContent = thresholds
      ? `${t("verdictSafeName")} < ${thresholds.review}; ${t("verdictReviewName")} ${thresholds.review}–<${thresholds.spam}; Spam ≥ ${thresholds.spam}`
      : displayValue(healthData.threshold);
  }

  async function loadModelInfo() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await fetch("/api/health", { signal: controller.signal });
      if (!response.ok) throw new Error(t("modelLoadError"));
      healthData = await response.json();
      render();
      $("#model-status").textContent = "";
      $("#model-status").classList.remove("error");
    } catch (error) {
      $("#model-status").textContent = error.name === "AbortError" ? t("modelTimeout") : t("modelLoadError");
      $("#model-status").classList.add("error");
    } finally {
      window.clearTimeout(timeout);
    }
  }

  window.addEventListener("seespam:languagechange", render);
  loadModelInfo();
})();
