// src/pages/Etudiant/utils/useProfile.js
import { useCallback, useEffect, useState } from "react";
import { consulterProfil } from "../../../clientEsb";
import { loadProfile, saveProfile } from "./stockageProfil";

/**
 * Renvoie le profil de l'utilisateur connecté.
 * Affiche tout de suite la version gardée sur l'appareil, puis la met à jour depuis le serveur.
 */
export default function useProfile() {
  const [profile, setProfile] = useState(loadProfile);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const p = await consulterProfil();
      if (p) saveProfile(p);
    } catch (err) {
      // Serveur injoignable ou jeton expiré : on garde la version locale
      console.warn("Profil non mis à jour :", err?.message || err);
    } finally {
      setLoading(false);
      setProfile(loadProfile());
    }
  }, []);

  useEffect(() => {
    refresh();
    const onChange = () => setProfile(loadProfile());
    window.addEventListener("profil-modifie", onChange);
    return () => window.removeEventListener("profil-modifie", onChange);
  }, [refresh]);

  return { profile, loading, refresh };
}

/** Nom affiché : « Prénom Nom » si disponibles, sinon le nom d'utilisateur. */
export const nomAffiche = (p) =>
  [p?.prenom, p?.nom].filter(Boolean).join(" ") ||
  p?.nomUtilisateur ||
  "Utilisateur";

/** +21622123456 -> +216 22 123 456 */
export const formatTelephone = (telephone = "") => {
  const m = String(telephone)
    .replace(/\s/g, "")
    .match(/^\+216(\d{2})(\d{3})(\d{3})$/);
  return m ? `+216 ${m[1]} ${m[2]} ${m[3]}` : telephone;
};