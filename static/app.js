(() => {
  "use strict";

  const EXAMPLES = {
    ex1: [
      {
        id: "Selamat! Anda memenangkan hadiah Rp 25 juta. Klaim sekarang di https://hadiah.example sebelum batas waktu berakhir.",
        en: "Congratulations! You won a $5,000 prize. Claim it now at https://prize.example before the offer expires."
      },
      {
        id: "Akun Anda akan diblokir hari ini. Verifikasi kata sandi melalui https://verifikasi.example agar akses tetap aktif.",
        en: "Your account will be blocked today. Verify your password at https://verify.example to keep access."
      },
      {
        id: "Transfer hadiah Anda tertahan. Bayar biaya administrasi sekarang melalui https://pencairan.example untuk menerima uang.",
        en: "Your prize transfer is on hold. Pay a processing fee at https://release.example to receive the money."
      },
      {
        id: "Paket gagal dikirim. Klik https://kirimulang.example dan bayar biaya pengiriman ulang sekarang.",
        en: "Delivery failed. Click https://redelivery.example and pay a redelivery fee now."
      },
      {
        id: "Anda terpilih mendapat voucher gratis! Tukarkan hadiah melalui https://voucher.example sekarang.",
        en: "You were selected for a free voucher! Redeem your reward at https://voucher.example now."
      }
    ],
    ex2: [
      {
        id: "Halo, rapat tim dipindah ke besok pukul 10. Tolong bawa laporan mingguan.",
        en: "Hi, the team meeting moved to 10 tomorrow. Please bring the weekly report."
      },
      {
        id: "Terima kasih sudah mengirim catatannya. Saya akan meninjau dan memberi kabar besok.",
        en: "Thanks for sending the notes. I’ll review them and get back to you tomorrow."
      },
      {
        id: "Jangan lupa, makan siang bersama tim hari Jumat pukul 12.30 di kantin.",
        en: "Reminder: team lunch is Friday at 12:30 in the cafeteria."
      },
      {
        id: "Buku yang kamu pinjam ada di meja saya. Silakan ambil saat kamu ke kantor.",
        en: "The book you borrowed is on my desk. Pick it up next time you’re in the office."
      },
      {
        id: "Saya sudah memperbarui dokumen proyek. Silakan beri komentar jika ada bagian yang perlu diubah.",
        en: "I updated the project document. Please leave a comment if anything needs changing."
      }
    ]
  };
  const $ = selector => document.querySelector(selector);
  const textInput = $("#text");
  const subjectInput = $("#subject");
  const formatInput = $("#format");
  const goButton = $("#go");
  const goLabel = $("#go-label");
  const t = (key, values) => window.seespamI18n.t(key, values);
  let latestPrediction = null;
  const lastExampleIndexes = {};

  function generateExample(id) {
    const examples = EXAMPLES[id];
    const previousIndex = lastExampleIndexes[id];
    const availableIndexes = examples
      .map((_, index) => index)
      .filter(index => index !== previousIndex);
    const index = availableIndexes[Math.floor(Math.random() * availableIndexes.length)];
    lastExampleIndexes[id] = index;
    return examples[index];
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  async function request(path, body) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      if (response.status === 429) throw new Error(t("rateLimited"));
      if (!response.ok) {
        let detail = t("checkFailed");
        try {
          const errorBody = await response.json();
          if (typeof errorBody.detail === "string") detail = errorBody.detail;
          else if (Array.isArray(errorBody.detail)) detail = errorBody.detail.map(item => item.msg).join(" ");
        } catch {
          // Keep the readable default if the server response is not JSON.
        }
        throw new Error(detail);
      }
      return await response.json();
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error(t("checkTimeout"));
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function setStatus(message, isError) {
    const status = $("#msg");
    status.textContent = message;
    status.classList.toggle("error", Boolean(isError));
  }

  function renderCategoryGuide(data) {
    const categories = [
      { label: "safe", range: `0–<${data.thresholds.review}` },
      { label: "review", range: `${data.thresholds.review}–<${data.thresholds.spam}` },
      { label: "spam", range: `≥${data.thresholds.spam}` }
    ];
    const cards = categories.map(category => {
      const current = category.label === data.label;
      const card = element("div", undefined, `category-card ${category.label}${current ? " is-current" : ""}`);
      card.setAttribute("role", "listitem");
      if (current) card.setAttribute("aria-current", "true");
      card.append(
        element("strong", t(`verdict${category.label[0].toUpperCase()}${category.label.slice(1)}`), "category-name"),
        element("span", category.range, "category-range")
      );
      if (current) card.append(element("span", t("categoryCurrent"), "category-current"));
      return card;
    });
    $("#category-guide").replaceChildren(...cards);
  }

  function renderPrediction(data) {
    latestPrediction = data;
    $("#result").classList.remove("hidden");
    const badge = $("#badge");
    badge.textContent = t(`verdict${data.label[0].toUpperCase()}${data.label.slice(1)}`);
    badge.className = `badge ${data.label}`;
    renderCategoryGuide(data);
    $("#score").textContent = t("scoreLabel", { score: data.score });
    $("#thr").textContent = t("thresholdsLabel", data.thresholds);
    const processing = data.processing || {};
    const processingNotes = [];
    if (processing.subject_scored) processingNotes.push(t("subjectScored"));
    if (processing.html_converted) processingNotes.push(t("htmlConverted"));
    if (processing.quoted_removed) processingNotes.push(t("quoteRemoved"));
    if (processing.signature_removed) processingNotes.push(t("signatureRemoved"));
    if (processing.truncated) processingNotes.push(t("textTruncated"));
    $("#processing-note").textContent = processingNotes.length
      ? `${processingNotes.join(" · ")}.`
      : t("noCleanup");
    $("#fill").style.width = `${Math.max(0, Math.min(100, data.score))}%`;
    $("#fill").className = `score-fill ${data.label}`;
    $("#mark").style.left = `${Math.max(0, Math.min(100, data.threshold))}%`;

    const features = data.features;
    $("#chips").replaceChildren(...[
      ["X1", t("featureTriggers"), `${features.x1}%`],
      ["X2", t("featureCaps"), `${features.x2}%`],
      ["X3", t("featureLinks"), features.x3]
    ].map(([code, label, value]) => {
      const card = element("div", undefined, "feature-card");
      card.append(
        element("span", code, "feature-code"),
        element("span", label, "feature-label"),
        element("strong", value, "feature-value")
      );
      return card;
    }));

    $("#hits").textContent = data.trigger_words.length
      ? data.trigger_words.join(", ")
      : t("noTriggers");

    const rules = data.rules || [];
    const rows = rules.map(rule => {
      const row = element("tr");
      const localizedRule = window.seespamI18n.language === "en"
        ? rule.rule
          .replace(/\bJIKA\b/g, "IF")
          .replace(/\bDAN\b/g, "AND")
          .replace(/\bMAKA\b/g, "THEN")
          .replace(/\bRendah\b/g, "Low")
          .replace(/\bSedang\b/g, "Medium")
          .replace(/\bTinggi\b/g, "High")
          .replace(/\bSedikit\b/g, "Few")
          .replace(/\bBanyak\b/g, "Many")
          .replace(/\bMencurigakan\b/g, "Review")
          .replace(/\bHam\b/g, "Safe")
        : rule.rule;
      row.append(element("td", localizedRule), element("td", rule.strength));
      return row;
    });
    if (!rows.length) {
      const row = element("tr");
      row.append(element("td", t("noRules"), "muted"), element("td", "—"));
      rows.push(row);
    }
    $("#rules").replaceChildren(...rows);
  }

  function updateCharacterCount() {
    const count = subjectInput.value.length + textInput.value.length + (subjectInput.value && textInput.value ? 1 : 0);
    const locale = window.seespamI18n.language === "id" ? "id-ID" : "en-US";
    $("#char-count").textContent = `${count.toLocaleString(locale)} / 100,000`;
  }

  window.addEventListener("seespam:languagechange", () => {
    updateCharacterCount();
    if (latestPrediction) renderPrediction(latestPrediction);
  });

  Object.keys(EXAMPLES).forEach(id => {
    $(`#${id}`).addEventListener("click", () => {
      const example = generateExample(id);
      subjectInput.value = "";
      formatInput.value = "text";
      textInput.value = example[window.seespamI18n.language];
      updateCharacterCount();
      textInput.focus();
    });
  });

  textInput.addEventListener("input", updateCharacterCount);
  subjectInput.addEventListener("input", updateCharacterCount);
  formatInput.addEventListener("change", () => {
    textInput.placeholder = formatInput.value === "html"
      ? t("bodyPlaceholderHtml")
      : t("bodyPlaceholderText");
    $("#format-help").textContent = t(formatInput.value === "html" ? "formatHelpHtml" : "formatHelpText");
  });
  textInput.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      goButton.click();
    }
  });

  goButton.addEventListener("click", async () => {
    const subject = subjectInput.value.trim();
    const text = textInput.value;
    setStatus("", false);
    if (!subject && !text.trim()) {
      setStatus(t("noContent"), true);
      textInput.focus();
      return;
    }
    if (subject.length + text.length + (subject && text ? 1 : 0) > 100_000) {
      setStatus(t("inputTooLong"), true);
      return;
    }

    const message = { subject };
    message[formatInput.value === "html" ? "html" : "text"] = text;
    goButton.disabled = true;
    goButton.setAttribute("aria-busy", "true");
    goLabel.textContent = t("checking");
    try {
      renderPrediction(await request("/api/predict", message));
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      goButton.disabled = false;
      goButton.removeAttribute("aria-busy");
      goLabel.textContent = t("checkButton");
    }
  });

  updateCharacterCount();
})();
