(() => {
  "use strict";

  const KEY = "seespam.settings";
  const THEMES = new Set(["system", "light", "dark"]);

  function read() {
    try {
      const theme = JSON.parse(localStorage.getItem(KEY) || "null")?.theme;
      return THEMES.has(theme) ? theme : "system";
    } catch (error) {
      console.error("Preferensi SeeSpam tidak dapat dibaca.", error);
      return "system";
    }
  }

  function apply(theme) {
    if (!THEMES.has(theme)) throw new Error("Pilihan tema tidak valid.");
    if (theme === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.dataset.theme = theme;
  }

  function save(theme) {
    if (!THEMES.has(theme)) throw new Error("Pilihan tema tidak valid.");
    localStorage.setItem(KEY, JSON.stringify({ theme }));
    apply(theme);
  }

  function reset() {
    localStorage.removeItem(KEY);
    apply("system");
  }

  window.seespamTheme = { read, apply, save, reset };
  apply(read());
})();
