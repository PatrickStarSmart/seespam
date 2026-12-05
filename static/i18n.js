(() => {
  "use strict";

  const messages = {
    id: {
      pageTitleHome: "SeeSpam — pemeriksaan pesan", pageTitleChecker: "Periksa teks — SeeSpam",
      pageTitleInbox: "Inbox Gmail — SeeSpam", pageTitleHelp: "Bantuan — SeeSpam",
      pageTitlePrivacy: "Privasi — SeeSpam", pageTitleSettings: "Pengaturan — SeeSpam",
      navAria: "Navigasi utama", chartAria: "Skor spam dari nol sampai seratus",
      signalsEyebrow: "01 / Sinyal", workflowEyebrow: "02 / Alur", consentEyebrow: "03 / Persetujuan",
      displayEyebrow: "Tampilan", readOnlyEyebrow: "Pemindaian baca-saja",
      navHome: "Beranda", navChecker: "Periksa teks", navInbox: "Inbox Gmail",
      navHelp: "Bantuan", navPrivacy: "Privasi", navSettings: "Pengaturan",
      language: "Bahasa", footerLine: "Keputusan tetap di tangan Anda.",
      landEyebrow: "Pemeriksaan pesan yang transparan",
      landTitle: "Kenali pola mencurigakan sebelum Anda merespons.",
      landLead: "Periksa pesan secara manual atau tinjau inbox Gmail dengan izin baca-saja. Lihat skor, kata pemicu, dan batas analisisnya.",
      landCheckCta: "Periksa sebuah pesan", landInboxCta: "Buka pemindaian Gmail",
      previewLabel: "Contoh hasil", previewSubject: "Permintaan verifikasi hadiah",
      previewScore: "Skor spam", previewFlag: "Review", previewReason: "Kata pemicu: hadiah, klaim",
      landMethodTitle: "Apa yang benar-benar diperiksa",
      landMethodLead: "Model mengukur sinyal teks, bukan niat atau konteks pengirim.",
      landSignal1: "Kecocokan kata", landSignal1Desc: "Kata pada leksikon lokal yang disimpan bersama model.",
      landSignal2: "Kapital dan simbol", landSignal2Desc: "Proporsi huruf kapital dan tanda !, $, % atau *.",
      landSignal3: "Tautan dan angka", landSignal3Desc: "URL serta rangkaian angka panjang.",
      landStepsTitle: "Tinjau dengan kendali Anda",
      landStep1Title: "Pilih sumber", landStep1Desc: "Tempel satu pesan atau pilih kategori dan rentang waktu Gmail.",
      landStep2Title: "Lihat alasan", landStep2Desc: "Setiap hasil menampilkan skor, verdict, dan kata pemicu.",
      landStep3Title: "Putuskan sendiri", landStep3Desc: "Safe, Review, dan Spam adalah petunjuk pola, bukan keputusan otomatis.",
      landThresholds: "Ambang awal: Safe di bawah 40, Review 40–54, Spam mulai 55.",
      landPrivacyTitle: "Pemindaian Gmail dengan persetujuan",
      landPrivacyDesc: "SeeSpam meminta akses Gmail baca-saja. Isi pesan diproses sementara dan tidak disimpan oleh aplikasi.",
      landPrivacyLink: "Baca kebijakan privasi dan persetujuan",
      checkerEyebrow: "Pemeriksa pesan", checkerTitle: "Periksa pesan atau email",
      resultTitle: "Penilaian pesan",
      checkerLead: "Subjek dan isi dinilai bersama. Teks di atas 5.000 karakter dipotong setelah pembersihan.",
      checkerPrompt: "Apa isi pesannya?", subjectLabel: "Subjek email",
      bodyPlaceholderText: "Tempel isi pesan atau email di sini…", bodyPlaceholderHtml: "Tempel sumber HTML email di sini…",
      formatHelpText: "Skor memakai maksimal 5.000 karakter hasil pembersihan. Tekan Ctrl + Enter untuk memeriksa.",
      formatHelpHtml: "HTML diubah menjadi teks sebelum diperiksa. Skor memakai maksimal 5.000 karakter hasil pembersihan.",
      optional: "(opsional)", formatLabel: "Format isi pesan", textOption: "Teks biasa",
      htmlOption: "HTML email", bodyLabel: "Isi pesan atau email",
      inputHelp: "Subjek ikut dinilai. Kutipan balasan dan tanda tangan umum dihapus jika dikenali.",
      charHelp: "Skor memakai maksimal 5.000 karakter hasil pembersihan. Tekan Ctrl + Enter untuk memeriksa.",
      checkButton: "Periksa pesan", spamExample: "Buat contoh spam", hamExample: "Buat contoh biasa",
      checking: "Memeriksa…", noContent: "Isi subjek atau pesan terlebih dahulu.",
      inputTooLong: "Input mentah tidak boleh melebihi 100.000 karakter.",
      checkTimeout: "Pemeriksaan melewati batas waktu 15 detik. Coba lagi.",
      checkFailed: "Pemeriksaan gagal. Coba lagi.", checkResult: "Hasil pemeriksaan",
      verdictSafe: "SAFE", verdictReview: "REVIEW", verdictSpam: "SPAM",
      verdictSafeName: "Aman", verdictReviewName: "Tinjau",
      categoryGuideTitle: "Kategori penilaian", categoryCurrent: "Hasil ini",
      scoreLabel: "Skor spam {score} / 100", thresholdsLabel: "Ambang: Review {review}, Spam {spam}.",
      subjectScored: "Subjek dinilai", htmlConverted: "HTML dikonversi ke teks",
      quoteRemoved: "Kutipan balasan dikenali dan dihapus",
      signatureRemoved: "Tanda tangan dikenali dan dihapus", textTruncated: "Teks dipotong menjadi 5.000 karakter",
      noCleanup: "Tidak ada kutipan balasan atau tanda tangan umum yang dikenali.",
      featureTriggers: "Kata pemicu", featureCaps: "Kapital & simbol", featureLinks: "Tautan & angka",
      activeRules: "Aturan fuzzy aktif", ruleHeader: "Aturan", strengthHeader: "Kekuatan",
      noRules: "Tidak ada aturan dengan kekuatan di atas 0.", noTriggers: "Tidak ada kata leksikon yang terdeteksi.",
      requestTimeout: "Permintaan melewati batas waktu. Coba lagi.",
      requestError: "Layanan tidak tersedia. Coba lagi.",
      settingsEyebrow: "Preferensi", settingsTitle: "Pengaturan",
      settingsLead: "Tema dan pilihan pemindaian disimpan di browser ini. Server tetap memvalidasi setiap batas.",
      themeTitle: "Tema tampilan", themeDesc: "Pilih tema untuk semua halaman SeeSpam.",
      themeSystem: "Ikuti perangkat", themeSystemDesc: "Gunakan tema sistem Anda",
      themeLight: "Terang", themeLightDesc: "Latar terang dengan kontras nyaman",
      themeDark: "Gelap", themeDarkDesc: "Latar gelap untuk cahaya redup",
      gmailSettingsTitle: "Pemindaian Gmail", gmailSettingsDesc: "Pilih jumlah, sumber, dan rentang pesan yang akan ditinjau.",
      countLabel: "Jumlah pesan (maksimal 50)", sourceLabel: "Sumber pesan",
      sourceInbox: "Inbox", sourceSpam: "Spam", sourcePromotions: "Promosi",
      sourceUpdates: "Pembaruan", sourceSocial: "Sosial", senderLabel: "Filter pengirim (opsional)",
      senderPlaceholder: "nama@contoh.com atau contoh.com",
      senderHelp: "Hanya alamat email atau domain yang diizinkan.",
      periodLabel: "Rentang waktu", period24h: "24 jam terakhir",
      period7d: "7 hari terakhir", period30d: "30 hari terakhir", periodCustom: "Rentang khusus",
      dateFrom: "Dari tanggal", dateTo: "Sampai tanggal", customLimit: "Rentang khusus dibatasi maksimal 90 hari.",
      saveSettings: "Simpan pengaturan", resetSettings: "Kembalikan bawaan",
      settingsSaved: "Pengaturan disimpan di browser ini.", settingsReset: "Pengaturan bawaan dipulihkan.",
      settingsInvalid: "Periksa kembali jumlah, pengirim, dan rentang tanggal.",
      inboxSettingsMissing: "Pengaturan belum disimpan. Gunakan bawaan atau atur pilihan di Pengaturan.",
      settingsThemeStatus: "Tema aktif", appearance: "Tampilan", defaultValue: "Ikuti perangkat",
      inboxTitle: "Tinjau pesan Gmail", inboxLead: "Hubungkan akun dengan akses baca-saja. Hasil hanya tersedia selama sesi browser ini.",
      consentLead: "Saya telah membaca dan menyetujui", privacyLink: "kebijakan privasi",
      consentLabel: "Saya setuju untuk memproses pesan yang saya pilih selama pemindaian.",
      connectButton: "Hubungkan Gmail", disconnectButton: "Putuskan Gmail",
      scanButton: "Pindai pesan", scanning: "Memindai…", filterLabel: "Filter verdict",
      filterAll: "Semua verdict", messageColumn: "Pesan", senderColumn: "Pengirim",
      verdictColumn: "Verdict", scoreColumn: "Skor", detailsColumn: "Rincian",
      notScored: "Tidak dinilai", unsupportedMessage: "Pesan tidak memiliki isi teks yang dapat dianalisis.",
      showDetails: "Lihat rincian", hideDetails: "Tutup rincian",
      inboxNotConnected: "Gmail belum terhubung. Baca dan setujui kebijakan privasi untuk melanjutkan.",
      inboxEmpty: "Tidak ada pesan yang cocok dengan pilihan ini.",
      inboxLoading: "Memuat status Gmail…", inboxError: "Pemindaian gagal. Silakan coba lagi.",
      sessionExpired: "Sesi Gmail berakhir. Hubungkan kembali untuk melanjutkan.",
      cooldown: "Tunggu {seconds} detik sebelum pemindaian berikutnya.",
      rateLimited: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.",
      notTestUser: "Akun ini belum ditambahkan sebagai pengguna uji di Google Cloud OAuth.",
      authError: "Google tidak menyelesaikan proses otorisasi. Coba lagi.",
      revokeFailed: "Sesi lokal dihapus, tetapi Google tidak mengonfirmasi pencabutan token.",
      consentRequired: "Baca dan setujui kebijakan privasi sebelum menghubungkan Gmail.",
      connectReady: "Gmail terhubung.", disconnectDone: "Gmail telah diputuskan.",
      loadingState: "Sedang menyiapkan pemindaian…", expiredState: "Sesi berakhir",
      privacyEyebrow: "Privasi dan persetujuan", privacyTitle: "Anda memilih apa yang dipindai.",
      privacyLead: "Hubungkan Gmail hanya setelah memahami data yang dibaca dan bagaimana hasilnya ditangani.",
      privacyScopeTitle: "Akses yang diminta", privacyScopeDesc: "Aplikasi hanya meminta izin Gmail baca-saja. Aplikasi tidak dapat mengirim, mengubah, menghapus, atau mengelola email.",
      privacyProcessingTitle: "Pemrosesan pesan", privacyProcessingDesc: "Pemindaian mengambil pesan sesuai kategori, tanggal, dan batas jumlah yang Anda pilih. Isi dibaca di memori untuk dihitung; isi pesan tidak disimpan di server.",
      privacyTokenTitle: "Token dan sesi", privacyTokenDesc: "Token OAuth disimpan sementara di memori server, bukan di cookie atau browser. Cookie sesi bertanda tangan, HttpOnly, Secure, dan SameSite=Lax. Token hilang saat server dimulai ulang.",
      privacyLimitsTitle: "Batas dan risiko", privacyLimitsDesc: "Model memeriksa kata, kapital/simbol, tautan, dan angka. Hasil Safe/Review/Spam bukan jaminan keamanan. Lampiran dan gambar tidak dianalisis.",
      privacyConsentText: "Dengan mencentang persetujuan, Anda meminta SeeSpam membaca dan menganalisis pesan yang Anda pilih. Anda dapat memutuskan koneksi kapan saja.",
      privacyBack: "Kembali ke Inbox Gmail", privacyNoStorage: "Tidak ada isi email yang disimpan.",
      helpEyebrow: "Bantuan", helpTitle: "Panduan penggunaan SeeSpam",
      helpLead: "Jawaban ringkas untuk pemeriksaan teks, pemindaian Gmail, dan hasil model.",
      helpQuestion1: "Bagaimana skor dihitung?", helpAnswer1: "Model fuzzy menggabungkan kecocokan leksikon, huruf kapital/simbol, dan tautan/rangkaian angka. Skor bukan pemahaman semantik.",
      helpQuestion2: "Apa arti Safe, Review, dan Spam?", helpAnswer2: "Ambang awalnya Safe di bawah 40, Review dari 40 hingga kurang dari 55, dan Spam mulai 55. Ambang ini belum dikalibrasi dengan metrik evaluasi yang tersedia.",
      helpQuestion3: "Apa yang dikirim ke Gmail?", helpAnswer3: "Pemindaian memakai Gmail API baca-saja, kategori dan rentang pilihan, maksimal 50 pesan. Isi email tidak disimpan oleh SeeSpam.",
      helpQuestion4: "Bagaimana jika hasilnya salah?", helpAnswer4: "Periksa pengirim dan tautan secara mandiri. Jangan bagikan kata sandi atau kode OTP, dan jangan jadikan skor satu-satunya dasar keputusan.",
      helpQuestion5: "Mengapa Google menolak akun saya?", helpAnswer5: "Jika aplikasi OAuth masih dalam mode pengujian, pemilik harus menambahkan akun Anda pada daftar Test users di Google Cloud Console.",
      helpQuestion6: "Apa batas pemindaian?", helpAnswer6: "Pemindaian maksimum 50 pesan, satu pemindaian per sesi setiap 30 detik, dan rentang tanggal khusus maksimum 90 hari.",
      helpMetaTitle: "Informasi model", modelVersion: "Versi", modelDate: "Tanggal model",
      modelParameters: "Parameter tersimpan", modelData: "Data pelatihan",
      modelMetrics: "Metrik evaluasi", modelThresholds: "Ambang verdict",
      modelUnavailable: "Belum tersedia", parameterDefinitionUnavailable: "definisi tidak tersedia",
      modelLoadError: "Metadata model tidak dapat dimuat.",
      modelTimeout: "Permintaan metadata melewati batas waktu.", safeDisclaimer: "Perkiraan pola, bukan kepastian. Jangan masukkan informasi rahasia."
    },
    en: {
      pageTitleHome: "SeeSpam — message screening", pageTitleChecker: "Text checker — SeeSpam",
      pageTitleInbox: "Gmail inbox — SeeSpam", pageTitleHelp: "Help — SeeSpam",
      pageTitlePrivacy: "Privacy — SeeSpam", pageTitleSettings: "Settings — SeeSpam",
      navAria: "Main navigation", chartAria: "Spam score from zero to one hundred",
      signalsEyebrow: "01 / Signals", workflowEyebrow: "02 / Workflow", consentEyebrow: "03 / Consent",
      displayEyebrow: "Appearance", readOnlyEyebrow: "Read-only scan",
      navHome: "Home", navChecker: "Text checker", navInbox: "Gmail inbox",
      navHelp: "Help", navPrivacy: "Privacy", navSettings: "Settings",
      language: "Language", footerLine: "The decision remains yours.",
      landEyebrow: "Transparent message screening",
      landTitle: "Spot suspicious patterns before you respond.",
      landLead: "Check a message manually or review Gmail with read-only permission. See the score, trigger words, and analysis limits.",
      landCheckCta: "Check a message", landInboxCta: "Open Gmail scan",
      previewLabel: "Example result", previewSubject: "Prize verification request",
      previewScore: "Spam score", previewFlag: "Review", previewReason: "Trigger words: prize, claim",
      landMethodTitle: "What is actually checked",
      landMethodLead: "The model measures text signals, not sender intent or context.",
      landSignal1: "Word matches", landSignal1Desc: "Words in the local lexicon bundled with the model.",
      landSignal2: "Caps and symbols", landSignal2Desc: "Share of uppercase letters and !, $, %, or * symbols.",
      landSignal3: "Links and numbers", landSignal3Desc: "URLs and long digit sequences.",
      landStepsTitle: "Review on your terms",
      landStep1Title: "Choose a source", landStep1Desc: "Paste one message or select a Gmail category and time range.",
      landStep2Title: "See the reasons", landStep2Desc: "Each result shows a score, verdict, and trigger words.",
      landStep3Title: "Decide for yourself", landStep3Desc: "Safe, Review, and Spam are pattern indicators, not automatic decisions.",
      landThresholds: "Initial thresholds: Safe below 40, Review 40–54, Spam at 55 or above.",
      landPrivacyTitle: "Gmail scanning with consent",
      landPrivacyDesc: "SeeSpam requests read-only Gmail access. Message content is processed temporarily and is not stored by the app.",
      landPrivacyLink: "Read the privacy notice and consent terms",
      checkerEyebrow: "Message checker", checkerTitle: "Check a message or email",
      resultTitle: "Message assessment",
      checkerLead: "Subject and body are scored together. Text over 5,000 characters is truncated after cleanup.",
      checkerPrompt: "What does the message say?", subjectLabel: "Email subject",
      bodyPlaceholderText: "Paste a message or email…", bodyPlaceholderHtml: "Paste email HTML source…",
      formatHelpText: "Scoring uses up to 5,000 cleaned characters. Press Ctrl + Enter to check.",
      formatHelpHtml: "HTML is converted to text before scoring. Scoring uses up to 5,000 cleaned characters.",
      optional: "(optional)", formatLabel: "Message format", textOption: "Plain text",
      htmlOption: "HTML email", bodyLabel: "Message or email body",
      inputHelp: "The subject is scored too. Recognized quoted replies and common signatures are removed.",
      charHelp: "Scoring uses up to 5,000 cleaned characters. Press Ctrl + Enter to check.",
      checkButton: "Check message", spamExample: "Generate spam example", hamExample: "Generate ordinary example",
      checking: "Checking…", noContent: "Enter a subject or message first.",
      inputTooLong: "Raw input cannot exceed 100,000 characters.",
      checkTimeout: "The check exceeded its 15-second time limit. Try again.",
      checkFailed: "The check failed. Try again.", checkResult: "Check result",
      verdictSafe: "SAFE", verdictReview: "REVIEW", verdictSpam: "SPAM",
      verdictSafeName: "Safe", verdictReviewName: "Review",
      categoryGuideTitle: "Assessment categories", categoryCurrent: "This result",
      scoreLabel: "Spam score {score} / 100", thresholdsLabel: "Thresholds: Review {review}, Spam {spam}.",
      subjectScored: "Subject scored", htmlConverted: "HTML converted to text",
      quoteRemoved: "Quoted reply detected and removed",
      signatureRemoved: "Signature detected and removed", textTruncated: "Text truncated to 5,000 characters",
      noCleanup: "No common quoted reply or signature was recognized.",
      featureTriggers: "Trigger words", featureCaps: "Caps & symbols", featureLinks: "Links & numbers",
      activeRules: "Active fuzzy rules", ruleHeader: "Rule", strengthHeader: "Strength",
      noRules: "No rule fired above 0.", noTriggers: "No lexicon words were detected.",
      requestTimeout: "The request timed out. Try again.",
      requestError: "The service is unavailable. Try again.",
      settingsEyebrow: "Preferences", settingsTitle: "Settings",
      settingsLead: "Theme and scan choices are saved in this browser. The server validates every limit again.",
      themeTitle: "Appearance", themeDesc: "Choose a theme for all SeeSpam pages.",
      themeSystem: "Use device setting", themeSystemDesc: "Follow your system theme",
      themeLight: "Light", themeLightDesc: "A light background with comfortable contrast",
      themeDark: "Dark", themeDarkDesc: "A dark background for low light",
      gmailSettingsTitle: "Gmail scanning", gmailSettingsDesc: "Choose how many messages, their source, and the time range to review.",
      countLabel: "Message count (maximum 50)", sourceLabel: "Message source",
      sourceInbox: "Inbox", sourceSpam: "Spam", sourcePromotions: "Promotions",
      sourceUpdates: "Updates", sourceSocial: "Social", senderLabel: "Sender filter (optional)",
      senderPlaceholder: "name@example.com or example.com",
      senderHelp: "Only an email address or domain is allowed.",
      periodLabel: "Time range", period24h: "Last 24 hours",
      period7d: "Last 7 days", period30d: "Last 30 days", periodCustom: "Custom range",
      dateFrom: "Start date", dateTo: "End date", customLimit: "Custom range is limited to 90 days.",
      saveSettings: "Save settings", resetSettings: "Restore defaults",
      settingsSaved: "Settings saved in this browser.", settingsReset: "Default settings restored.",
      settingsInvalid: "Check the message count, sender, and date range.",
      inboxSettingsMissing: "No settings saved yet. Use defaults or choose options in Settings.",
      settingsThemeStatus: "Active theme", appearance: "Appearance", defaultValue: "Use device setting",
      inboxTitle: "Review Gmail messages", inboxLead: "Connect with read-only access. Results exist only for this browser session.",
      consentLead: "I have read and agree to the", privacyLink: "privacy notice",
      consentLabel: "I consent to processing the messages I select for scanning.",
      connectButton: "Connect Gmail", disconnectButton: "Disconnect Gmail",
      scanButton: "Scan messages", scanning: "Scanning…", filterLabel: "Filter verdict",
      filterAll: "All verdicts", messageColumn: "Message", senderColumn: "Sender",
      verdictColumn: "Verdict", scoreColumn: "Score", detailsColumn: "Details",
      notScored: "Not scored", unsupportedMessage: "This message has no text content that can be analyzed.",
      showDetails: "Show details", hideDetails: "Hide details",
      inboxNotConnected: "Gmail is not connected. Read and accept the privacy notice to continue.",
      inboxEmpty: "No messages match these choices.",
      inboxLoading: "Loading Gmail status…", inboxError: "The scan failed. Please try again.",
      sessionExpired: "The Gmail session expired. Reconnect to continue.",
      cooldown: "Wait {seconds} seconds before scanning again.",
      rateLimited: "Too many requests. Wait a moment, then try again.",
      notTestUser: "This account has not been added as a test user in Google Cloud OAuth.",
      authError: "Google could not complete authorization. Try again.",
      revokeFailed: "The local session was cleared, but Google did not confirm token revocation.",
      consentRequired: "Read and accept the privacy notice before connecting Gmail.",
      connectReady: "Gmail connected.", disconnectDone: "Gmail disconnected.",
      loadingState: "Preparing your scan…", expiredState: "Session expired",
      privacyEyebrow: "Privacy and consent", privacyTitle: "You choose what gets scanned.",
      privacyLead: "Connect Gmail only after understanding what is read and how results are handled.",
      privacyScopeTitle: "Requested access", privacyScopeDesc: "The app requests Gmail read-only permission only. It cannot send, modify, delete, or manage email.",
      privacyProcessingTitle: "Message processing", privacyProcessingDesc: "The scan fetches messages according to your selected category, dates, and count limit. Content is read in memory for scoring and is not stored on the server.",
      privacyTokenTitle: "Tokens and sessions", privacyTokenDesc: "OAuth tokens are stored temporarily in server memory, not in cookies or the browser. The signed session cookie is HttpOnly, Secure, and SameSite=Lax. Tokens are lost when the server restarts.",
      privacyLimitsTitle: "Limits and risks", privacyLimitsDesc: "The model checks words, caps/symbols, links, and numbers. Safe/Review/Spam is not a security guarantee. Attachments and images are not analyzed.",
      privacyConsentText: "By checking the consent box, you ask SeeSpam to read and analyze the messages you select. You can disconnect at any time.",
      privacyBack: "Return to Gmail inbox", privacyNoStorage: "Email content is not stored.",
      helpEyebrow: "Help", helpTitle: "SeeSpam usage guide",
      helpLead: "Quick answers about text checks, Gmail scanning, and model results.",
      helpQuestion1: "How is the score calculated?", helpAnswer1: "The fuzzy model combines lexicon matches, uppercase/symbols, and links/long digit sequences. It does not understand semantics.",
      helpQuestion2: "What do Safe, Review, and Spam mean?", helpAnswer2: "Initial thresholds are Safe below 40, Review from 40 to below 55, and Spam at 55 or above. These thresholds have not been calibrated against available evaluation metrics.",
      helpQuestion3: "What is sent to Gmail?", helpAnswer3: "Scanning uses the Gmail API read-only scope, selected category and date range, and a maximum of 50 messages. SeeSpam does not store email content.",
      helpQuestion4: "What if the result is wrong?", helpAnswer4: "Check the sender and links independently. Never share passwords or one-time codes, and do not rely on the score alone.",
      helpQuestion5: "Why did Google reject my account?", helpAnswer5: "If OAuth is in testing mode, the owner must add your account to the Test users list in Google Cloud Console.",
      helpQuestion6: "What are the scan limits?", helpAnswer6: "A scan reads at most 50 messages, has a 30-second per-session cooldown, and custom dates are limited to 90 days.",
      helpMetaTitle: "Model information", modelVersion: "Version", modelDate: "Model date",
      modelParameters: "Stored parameters", modelData: "Training data",
      modelMetrics: "Evaluation metrics", modelThresholds: "Verdict thresholds",
      modelUnavailable: "Not available", parameterDefinitionUnavailable: "definition unavailable",
      modelLoadError: "Model metadata could not be loaded.",
      modelTimeout: "The metadata request timed out.", safeDisclaimer: "Pattern estimates, not certainty. Do not enter sensitive information."
    }
  };

  const LANGUAGE_KEY = "seespam.language";
  let language = "id";

  function t(key, values) {
    let value = messages[language][key] || messages.id[key] || key;
    Object.entries(values || {}).forEach(([name, replacement]) => {
      value = value.replaceAll(`{${name}}`, String(replacement));
    });
    return value;
  }

  function apply(nextLanguage) {
    language = nextLanguage === "en" ? "en" : "id";
    document.documentElement.lang = language;
    document.querySelectorAll("[data-i18n]").forEach(node => {
      node.textContent = t(node.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(node => {
      node.setAttribute("placeholder", t(node.dataset.i18nPlaceholder));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(node => {
      node.setAttribute("aria-label", t(node.dataset.i18nAria));
    });
    const selector = document.querySelector("#language-selector");
    if (selector) selector.value = language;
    window.dispatchEvent(new Event("seespam:languagechange"));
  }

  try {
    language = localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "id";
  } catch (error) {
    console.warn("Language preference could not be read.");
  }
  apply(language);

  const selector = document.querySelector("#language-selector");
  if (selector) {
    selector.addEventListener("change", () => {
      apply(selector.value);
      try {
        localStorage.setItem(LANGUAGE_KEY, language);
      } catch (error) {
        console.warn("Language preference could not be saved.");
      }
    });
  }

  window.seespamI18n = { t, apply, get language() { return language; } };
})();
