import { useCallback, useEffect, useState } from "react";
import { INITIAL_NOTIFICATIONS } from "../../composants/donnees";
import { AdminNotificationsContext } from "./notificationsAdmin";
import { STATUT, useDemandes } from "../Etudiant/utils/demandesUniversite";

// Demandes étudiants déjà signalées à l'admin (pour ne pas notifier deux fois après un rechargement)
const CLE_VUES = "demandesNotifiees";
const lireVues = () => {
  try {
    return JSON.parse(localStorage.getItem(CLE_VUES) || "[]");
  } catch {
    return [];
  }
};

export function AdminProvider({ children }) {
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const demandes = useDemandes();

  const pushNotification = useCallback((title, text) => {
    setNotifications((prev) => [
      // Math.random : deux notifications créées dans la même milliseconde gardent des identifiants différents
      { id: Date.now() + Math.random(), title, text, time: "à l'instant", read: false },
      ...prev,
    ]);
  }, []);

  // Une nouvelle demande d'étudiant « en cours » = une notification pour l'admin
  useEffect(() => {
    const vues = lireVues();
    const nouvelles = demandes.filter((d) => d.statut === STATUT.ATTENTE && !vues.includes(d.id));
    if (nouvelles.length === 0) return;

    nouvelles.forEach((d) =>
      pushNotification("Nouvelle demande étudiant", `${d.nomComplet} · ${d.niveau} ${d.section} attend ta validation.`),
    );
    localStorage.setItem(CLE_VUES, JSON.stringify([...vues, ...nouvelles.map((d) => d.id)]));
  }, [demandes, pushNotification]);

  const markRead = useCallback((id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  return (
    <AdminNotificationsContext.Provider
      value={{ notifications, pushNotification, markRead, markAllRead }}
    >
      {children}
    </AdminNotificationsContext.Provider>
  );
}