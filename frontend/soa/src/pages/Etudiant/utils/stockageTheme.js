// src/pages/Etudiant/themeStore.js
// Thème de l'espace étudiant : « clair », « sombre » ou « auto » (suit l'appareil).
// Le choix est gardé dans le navigateur et appliqué dès le chargement de l'application :
// il suffit d'importer ce fichier une fois dans App.jsx.
import { useSyncExternalStore } from "react";
import "../notif/ModeSombre.css";

const CLE = "themeEtudiant";
const CHOIX = ["clair", "sombre", "auto"];

const media =
  typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

export const lireChoix = () => {
  try {
    const v = localStorage.getItem(CLE);
    return CHOIX.includes(v) ? v : "clair";
  } catch {
    return "clair";
  }
};

const estSombre = (choix) => choix === "sombre" || (choix === "auto" && !!media?.matches);

// Pose data-theme="dark" ou "light" sur <html> : ModeSombre.css s'appuie dessus
export function appliquerTheme(choix = lireChoix()) {
  document.documentElement.dataset.theme = estSombre(choix) ? "dark" : "light";
}

const ecouteurs = new Set();
const abonner = (f) => {
  ecouteurs.add(f);
  return () => ecouteurs.delete(f);
};

export function definirTheme(choix) {
  if (!CHOIX.includes(choix)) return;
  try {
    localStorage.setItem(CLE, choix);
  } catch {
    /* stockage indisponible : le thème sera appliqué mais pas conservé */
  }
  appliquerTheme(choix);
  ecouteurs.forEach((f) => f());
}

// En mode « auto », suit le changement de réglage de l'appareil en direct
media?.addEventListener?.("change", () => {
  if (lireChoix() === "auto") appliquerTheme();
});

appliquerTheme();

export function useTheme() {
  const choix = useSyncExternalStore(abonner, lireChoix, () => "clair");
  return [choix, definirTheme];
}