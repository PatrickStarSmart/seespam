(() => {
  "use strict";

  const SCAN_KEY = "seespam.scan-settings";
  const SENDER_PATTERN = /^(?:[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}|(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,})$/;
  const $ = selector => document.querySelector(selector);
  const t = (key, values) => window.seespamI18n.t(key, values);
  const THEMES = {
    system: "themeSystem",
    light: "themeLight",
    dark: "themeDark"
  };

  function currentTheme() {
    return document.querySelector('input[name="theme"]:checked')?.value || "system";
  }

  function setStatus(key, isError) {
    const status = $("#status");
    status.textContent = t(key);
    status.classList.toggle("error", Boolean(isError));
  }

  function refreshTheme() {
    $("#sTheme").textContent = t(THEMES[currentTheme()]);
    document.querySelectorAll('input[name="theme"]').forEach(input => {
      input.closest(".theme-choice").classList.toggle("selected", input.checked);
    });
  }

  function setCustomDateVisibility() {
    $("#custom-dates").classList.toggle("hidden", $("#scan-period").value !== "custom");
  }

  function settingsFromForm() {
    const count = Number($("#scan-count").value);
    const source = $("#scan-source").value;
    const sender = $("#sender-filter").value.trim();
    const period = $("#scan-period").value;
    if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error(t("settingsInvalid"));
    if (sender && !SENDER_PATTERN.test(sender)) throw new Error(t("settingsInvalid"));
    const settings = { count, source, period };
    if (sender) settings.sender = sender;
    if (period === "custom") {
      const dateFrom = $("#date-from").value;
      const dateTo = $("#date-to").value;
      if (!dateFrom || !dateTo) throw new Error(t("settingsInvalid"));
      const start = Date.parse(`${dateFrom}T00:00:00Z`);
      const end = Date.parse(`${dateTo}T00:00:00Z`);
      if (start > end || (end - start) / 86_400_000 > 90) throw new Error(t("settingsInvalid"));
      settings.date_from = dateFrom;
      settings.date_to = dateTo;
    }
    return settings;
  }

  function loadScanSettings() {
    let settings = null;
    try {
      settings = JSON.parse(localStorage.getItem(SCAN_KEY) || "null");
    } catch (error) {
      console.warn("Saved scan preferences could not be read.");
    }
    if (settings && typeof settings === "object") {
      if (Number.isInteger(settings.count)) $("#scan-count").value = settings.count;
      if (["inbox", "spam", "promotions", "updates", "social"].includes(settings.source)) {
        $("#scan-source").value = settings.source;
      }
      if (typeof settings.sender === "string") $("#sender-filter").value = settings.sender;
      if (["24h", "7d", "30d", "custom"].includes(settings.period)) $("#scan-period").value = settings.period;
      if (typeof settings.date_from === "string") $("#date-from").value = settings.date_from;
      if (typeof settings.date_to === "string") $("#date-to").value = settings.date_to;
    }
    setCustomDateVisibility();
  }

  const savedTheme = window.seespamTheme.read();
  const themeInput = document.querySelector(`input[name="theme"][value="${savedTheme}"]`);
  if (themeInput) themeInput.checked = true;
  refreshTheme();
  document.querySelectorAll('input[name="theme"]').forEach(input => input.addEventListener("change", refreshTheme));

  $("#scan-period").addEventListener("change", setCustomDateVisibility);
  loadScanSettings();

  $("#save").addEventListener("click", () => {
    try {
      const scanSettings = settingsFromForm();
      window.seespamTheme.save(currentTheme());
      localStorage.setItem(SCAN_KEY, JSON.stringify(scanSettings));
      setStatus("settingsSaved", false);
      refreshTheme();
    } catch (error) {
      console.error("Settings could not be saved.");
      const status = $("#status");
      status.textContent = error.message || t("settingsInvalid");
      status.classList.add("error");
    }
  });

  $("#reset").addEventListener("click", () => {
    try {
      window.seespamTheme.reset();
      $('input[name="theme"][value="system"]').checked = true;
      localStorage.removeItem(SCAN_KEY);
      $("#scan-count").value = 30;
      $("#scan-source").value = "inbox";
      $("#sender-filter").value = "";
      $("#scan-period").value = "7d";
      $("#date-from").value = "";
      $("#date-to").value = "";
      setCustomDateVisibility();
      refreshTheme();
      setStatus("settingsReset", false);
    } catch (error) {
      console.error("Settings could not be reset.");
      const status = $("#status");
      status.textContent = t("requestError");
      status.classList.add("error");
    }
  });

  window.addEventListener("seespam:languagechange", refreshTheme);
})();
