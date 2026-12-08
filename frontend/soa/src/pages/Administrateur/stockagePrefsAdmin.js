import { useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "color-scheme";
const PREFS_STORAGE_KEY = "edutruck_admin_prefs";

const VALID_THEMES = new Set(["system", "light", "dark"]);
const VALID_LANDINGS = new Set([
  "/admin/dashboard",
  "/admin/enseignants",
  "/admin/matieres",
  "/admin/demandes",
  "/admin/validations",
]);

export const DEFAULT_ADMIN_PREFS = Object.freeze({
  defaultLanding: "/admin/dashboard",
  density: "comfortable", // "comfortable" | "compact"
  confirmBeforeAction: true,
  warnBeforeLockExpiry: true,
  dashboardAutoRefreshSec: 0, // 0 | 60 | 300
});

const systemDarkMedia =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function readThemeChoice() {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return raw === "light" || raw === "dark" ? raw : "system";
  } catch {
    return "system";
  }
}

export function getSystemColorScheme() {
  return systemDarkMedia?.matches ? "dark" : "light";
}

export function getResolvedAdminColorScheme(choice = readThemeChoice()) {
  if (choice === "light" || choice === "dark") return choice;
  return getSystemColorScheme();
}

export function applyAdminColorScheme(choice = readThemeChoice()) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = choice === "light" || choice === "dark" ? choice : "light dark";
  if (meta && meta.getAttribute("content") !== content) {
    meta.setAttribute("content", content);
  }
}

export function setThemeChoice(nextChoice) {
  const choice = VALID_THEMES.has(nextChoice) ? nextChoice : "system";
  try {
    if (choice === "system") {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, choice);
    }
  } catch {
    /* ignore storage errors; meta element update still applies immediately */
  }
  applyAdminColorScheme(choice);
  notify();
}

function sanitizePrefs(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  return {
    defaultLanding: VALID_LANDINGS.has(input.defaultLanding)
      ? input.defaultLanding
      : DEFAULT_ADMIN_PREFS.defaultLanding,
    density:
      input.density === "compact" ? "compact" : DEFAULT_ADMIN_PREFS.density,
    confirmBeforeAction:
      typeof input.confirmBeforeAction === "boolean"
        ? input.confirmBeforeAction
        : DEFAULT_ADMIN_PREFS.confirmBeforeAction,
    warnBeforeLockExpiry:
      typeof input.warnBeforeLockExpiry === "boolean"
        ? input.warnBeforeLockExpiry
        : DEFAULT_ADMIN_PREFS.warnBeforeLockExpiry,
    dashboardAutoRefreshSec: [0, 60, 300].includes(
      Number(input.dashboardAutoRefreshSec),
    )
      ? Number(input.dashboardAutoRefreshSec)
      : DEFAULT_ADMIN_PREFS.dashboardAutoRefreshSec,
  };
}

let cachedPrefs = (() => {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    return sanitizePrefs(raw ? JSON.parse(raw) : {});
  } catch {
    return { ...DEFAULT_ADMIN_PREFS };
  }
})();

export function getAdminPrefs() {
  return cachedPrefs;
}

export function updateAdminPrefs(patch) {
  const next = sanitizePrefs({ ...cachedPrefs, ...patch });
  cachedPrefs = next;
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* keep in-memory prefs when localStorage fails */
  }
  notify();
  return next;
}

export function resetAdminPrefs() {
  setThemeChoice("system");
  return updateAdminPrefs(DEFAULT_ADMIN_PREFS);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === THEME_STORAGE_KEY) {
      applyAdminColorScheme(readThemeChoice());
      notify();
    } else if (e.key === PREFS_STORAGE_KEY) {
      try {
        cachedPrefs = sanitizePrefs(e.newValue ? JSON.parse(e.newValue) : {});
      } catch {
        cachedPrefs = { ...DEFAULT_ADMIN_PREFS };
      }
      notify();
    }
  });
}

systemDarkMedia?.addEventListener?.("change", () => {
  applyAdminColorScheme(readThemeChoice());
  notify();
});

applyAdminColorScheme();

export function useAdminTheme() {
  const choice = useSyncExternalStore(subscribe, readThemeChoice, () => "system");
  const resolved = getResolvedAdminColorScheme(choice);
  const systemScheme = useSyncExternalStore(
    subscribe,
    getSystemColorScheme,
    () => "light",
  );
  return { choice, resolved, systemScheme, setChoice: setThemeChoice };
}

export function useAdminPrefs() {
  return useSyncExternalStore(
    subscribe,
    getAdminPrefs,
    () => DEFAULT_ADMIN_PREFS,
  );
}
