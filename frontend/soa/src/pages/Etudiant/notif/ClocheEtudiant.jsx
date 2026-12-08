// src/pages/Etudiant/notif/ClocheEtudiant.jsx
// Cloche de notifications de l'étudiant, prête à poser dans n'importe quelle page
// (dashboard, notes, bulletins, messagerie, informations, paramètres...).
// Tout est inclus : notifications, style et navigation au clic.
import { useNavigate } from "react-router-dom";
import NotificationBell from "../../../composants/ClocheNotification";
import useNotificationsEtudiant from "../utils/useNotificationsEtudiant";
import { loadProfile } from "../utils/stockageProfil";
import "../../../composants/ClocheNotification.css";
import "./ClocheNotificationEtudiant.css";

export default function ClocheEtudiant({ displayName = "" }) {
  const navigate = useNavigate();
  const email = loadProfile()?.email || displayName;
  const { notifications, markRead, markAllRead } = useNotificationsEtudiant(email);

  return (
    <NotificationBell
      notifications={notifications}
      onMarkRead={(id) => {
        markRead(id);
        navigate("/etudiant/informations");
      }}
      onMarkAllRead={markAllRead}
    />
  );
}