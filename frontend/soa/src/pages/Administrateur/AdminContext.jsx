import { useCallback, useState } from "react";
import { INITIAL_NOTIFICATIONS } from "../../composants/data";
import { AdminNotificationsContext } from "./adminNotifications";

export function AdminProvider({ children }) {
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const pushNotification = useCallback((title, text) => {
    setNotifications((prev) => [
      { id: Date.now(), title, text, time: "à l'instant", read: false },
      ...prev,
    ]);
  }, []);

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
