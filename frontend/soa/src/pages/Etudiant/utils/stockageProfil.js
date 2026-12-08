// src/pages/Etudiant/profileStore.js
// Garde le profil { nomUtilisateur, email, telephone, photoProfil, prenom, nom } pour l'afficher dans le dashboard et la page profil.

const KEY = "profil";

// Le profil est rangé au même endroit que le jeton (localStorage si « se souvenir de moi », sinon sessionStorage)
const store = () =>
  localStorage.getItem("jeton") ? localStorage : sessionStorage;

export function loadProfile() {
  try {
    // Lire d'abord à l'endroit où on écrit, pour ne pas afficher le profil d'un ancien utilisateur
    const area = store();
    const other = area === localStorage ? sessionStorage : localStorage;
    return JSON.parse(area.getItem(KEY) || other.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

/** Fusionne les nouvelles valeurs avec le profil existant (les champs vides ne l'écrasent pas). */
export function saveProfile(patch) {
  const clean = Object.fromEntries(
    Object.entries(patch).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );
  store().setItem(KEY, JSON.stringify({ ...loadProfile(), ...clean }));
  window.dispatchEvent(new Event("profil-modifie"));
}

export function clearProfile() {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  window.dispatchEvent(new Event("profil-modifie"));
}

/**
 * Transforme la photo choisie à l'inscription en petit avatar carré (256 px, JPEG).
 * On ne garde pas l'image d'origine (jusqu'à 5 Mo) : trop lourde pour le navigateur.
 */
export function makeAvatar(file, size = 256) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d").drawImage(
        img,
        (img.width - s) / 2,
        (img.height - s) / 2,
        s,
        s,
        0,
        0,
        size,
        size,
      );
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible"));
    };
    img.src = url;
  });
}
