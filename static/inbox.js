(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);
  const consent = $("#consent");
  const connectButton = $("#connect");
  const scanButton = $("#scan");
  const resultsBody = $("#results");
  let messages = [];
  let connected = false;
  let savedSettings = null;

  function t(key, values) {
    return window.seespamI18n.t(key, values);
  }

  function setStatus(selector, text, isError) {
    const node = $(selector);
    node.textContent = text;
    node.classList.toggle("error", Boolean(isError));
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function loadSavedSettings() {
    try {
      const settings = JSON.parse(localStorage.getItem("seespam.scan-settings") || "null");
      savedSettings = settings && typeof settings === "object" ? settings : null;
    } catch (error) {
      console.warn("Saved scan preferences could not be read.");
      savedSettings = null;
    }
    const summary = $("#scan-summary");
    if (!savedSettings) {
      summary.textContent = t("inboxSettingsMissing") || t("navSettings");
      return;
    }
    const sources = ["inbox", "spam", "promotions", "updates", "social"];
    const sourceValue = sources.includes(savedSettings.source) ? savedSettings.source : "inbox";
    const source = t(`source${sourceValue[0].toUpperCase()}${sourceValue.slice(1)}`);
    const periodKey = { "24h": "period24h", "7d": "period7d", "30d": "period30d", custom: "periodCustom" }[savedSettings.period] || "period7d";
    const count = Number.isInteger(savedSettings.count) ? savedSettings.count : 30;
    const sender = typeof savedSettings.sender === "string" ? savedSettings.sender : "";
    summary.textContent = `${count} · ${source} · ${t(periodKey)}${sender ? ` · ${sender}` : ""}`;
  }

  async function fetchJson(url, options) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90_000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      if (response.status === 401) {
        setStatus("#inbox-status", t("sessionExpired"), true);
        window.setTimeout(() => { window.location.href = "/auth/login"; }, 500);
        throw new Error(t("sessionExpired"));
      }
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("Retry-After") || 30);
        throw new Error(t("cooldown", { seconds: retryAfter }));
      }
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        if (response.status === 403) throw new Error(t("consentRequired"));
        throw new Error(typeof body.detail === "string" ? body.detail : t("inboxError"));
      }
      return await response.json();
    } catch (error) {
      if (error.name === "AbortError") throw new Error(t("requestTimeout"));
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function updateConnection(isConnected) {
    connected = isConnected;
    $("#connection-status").textContent = isConnected ? t("connectReady") : t("inboxNotConnected");
    $("#connection-status").classList.toggle("connected", isConnected);
    $("#logout-form").classList.toggle("hidden", !isConnected);
    connectButton.classList.toggle("hidden", isConnected);
    connectButton.disabled = isConnected || !consent.checked;
    scanButton.disabled = !isConnected || !consent.checked;
  }

  async function loadConnection() {
    setStatus("#inbox-status", t("inboxLoading"), false);
    try {
      const user = await fetchJson("/api/me");
      if (user.expired) {
        setStatus("#inbox-status", t("sessionExpired"), true);
      } else {
        setStatus("#inbox-status", "", false);
      }
      consent.checked = Boolean(user.consent_accepted);
      updateConnection(user.connected);
    } catch (error) {
      setStatus("#inbox-status", t("requestError"), true);
      updateConnection(false);
    }
  }

  function renderDetails(message) {
    const details = element("details", undefined, "row-details");
    const summary = element("summary", t("showDetails"));
    const content = element("div", undefined, "row-detail-content");
    details.addEventListener("toggle", () => {
      summary.textContent = details.open ? t("hideDetails") : t("showDetails");
    });
    if (message.processing.unsupported) {
      content.append(element("p", t("unsupportedMessage")));
      details.append(summary, content);
      return details;
    }
    const score = element("p", `${t("scoreLabel", { score: message.score })} · ${t("thresholdsLabel", message.thresholds)}`);
    const triggers = element("p", `${t("featureTriggers")}: ${message.trigger_words.length ? message.trigger_words.join(", ") : t("noTriggers")}`);
    const featureLine = element("p", `X1 ${message.features.x1}% · X2 ${message.features.x2}% · X3 ${message.features.x3}`);
    content.append(score, triggers, featureLine);
    const flags = [];
    if (message.processing.subject_scored) flags.push(t("subjectScored"));
    if (message.processing.html_converted) flags.push(t("htmlConverted"));
    if (message.processing.quoted_removed) flags.push(t("quoteRemoved"));
    if (message.processing.signature_removed) flags.push(t("signatureRemoved"));
    if (message.processing.truncated) flags.push(t("textTruncated"));
    if (flags.length) content.append(element("p", flags.join(" · ")));
    details.append(summary, content);
    return details;
  }

  function renderMessages() {
    const filter = $("#verdict-filter").value;
    const filtered = messages.filter(message => filter === "all" || message.label === filter);
    const rows = filtered.map(message => {
      const row = element("tr");
      row.append(
        element("td", message.subject || "—", "message-subject"),
        element("td", message.from || "—", "sender-cell"),
      );
      const verdictCell = element("td");
      verdictCell.append(element("span", message.verdict, `badge ${message.label}`));
      row.append(verdictCell, element("td", message.score ?? t("notScored")), element("td"));
      row.lastElementChild.append(renderDetails(message));
      return row;
    });
    resultsBody.replaceChildren(...rows);
    $("#empty-state").classList.toggle("hidden", filtered.length > 0);
  }

  consent.addEventListener("change", () => {
    connectButton.disabled = connected || !consent.checked;
    scanButton.disabled = !connected || !consent.checked;
    if (!consent.checked && connected) {
      $("#logout-form").submit();
      return;
    }
    if (!consent.checked) {
      fetchJson("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepted: false }),
      }).catch(error => setStatus("#inbox-status", error.message || t("requestError"), true));
    }
  });

  connectButton.addEventListener("click", async () => {
    if (!consent.checked) {
      setStatus("#inbox-status", t("consentRequired"), true);
      return;
    }
    connectButton.disabled = true;
    try {
      await fetchJson("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepted: true }),
      });
      window.location.href = "/auth/login";
    } catch (error) {
      setStatus("#inbox-status", error.message || t("requestError"), true);
      connectButton.disabled = false;
    }
  });

  scanButton.addEventListener("click", async () => {
    if (!connected) return;
    if (!savedSettings) loadSavedSettings();
    const settings = savedSettings || { count: 30, source: "inbox", period: "7d" };
    scanButton.disabled = true;
    scanButton.setAttribute("aria-busy", "true");
    scanButton.textContent = t("scanning");
    setStatus("#scan-status", t("loadingState"), false);
    $("#empty-state").classList.add("hidden");
    try {
      const result = await fetchJson("/api/gmail/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      messages = result.results || [];
      renderMessages();
      setStatus("#scan-status", `${result.count} · ${t("scanButton")}`, false);
      if (!messages.length) $("#empty-state").classList.remove("hidden");
    } catch (error) {
      setStatus("#scan-status", error.message || t("inboxError"), true);
    } finally {
      scanButton.disabled = !connected;
      scanButton.removeAttribute("aria-busy");
      scanButton.textContent = t("scanButton");
    }
  });

  $("#verdict-filter").addEventListener("change", renderMessages);
  window.addEventListener("seespam:languagechange", () => {
    updateConnection(connected);
    loadSavedSettings();
    renderMessages();
  });
  loadSavedSettings();
  const params = new URLSearchParams(window.location.search);
  function showRedirectStatus() {
    if (params.get("auth_error") === "not_test_user") setStatus("#inbox-status", t("notTestUser"), true);
    else if (params.has("auth_error")) setStatus("#inbox-status", t("authError"), true);
    else if (params.get("logout") === "revoke_failed") setStatus("#inbox-status", t("revokeFailed"), true);
    else if (params.get("logout") === "success") setStatus("#inbox-status", t("disconnectDone"), false);
    else if (params.has("connected")) setStatus("#inbox-status", t("connectReady"), false);
  }
  loadConnection().finally(showRedirectStatus);
})();
