/**
 * Shared Dark / Light theme state and toggle wiring for index.html and demo.html.
 * Works over both http:// and file:// without module CORS restrictions.
 */
(function (root) {
  const THEME_KEY = "canteen-split-theme-v1";

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // Ignore storage errors
    }
    return "dark";
  }

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);

    const btn = document.getElementById("theme-toggle-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", String(next === "light"));
      btn.textContent = next === "light" ? "Dark Mode" : "Light Mode";
    }

    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage errors
    }

    root.dispatchEvent(new CustomEvent("canteen:themechange", { detail: { theme: next } }));
    return next;
  }

  function initTheme() {
    applyTheme(getSavedTheme());
    const btn = document.getElementById("theme-toggle-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "light" ? "dark" : "light");
      });
    }
  }

  root.CanteenTheme = {
    getTheme() {
      return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    },
    applyTheme,
    initTheme,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTheme);
  } else {
    initTheme();
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
