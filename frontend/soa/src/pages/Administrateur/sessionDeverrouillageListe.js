import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminPrefs } from "./stockagePrefsAdmin";

export const formatLockCountdown = (msLeft) => {
  const totalSec = Math.max(0, Math.ceil(msLeft / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const min = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const sec = String(totalSec % 60).padStart(2, "0");
  return hrs > 0
    ? `${String(hrs).padStart(2, "0")}:${min}:${sec}`
    : `${min}:${sec}`;
};

export function useListUnlockSession({
  getSession,
  unlock,
  lock,
  unlockedMessage,
  lockedMessage,
  expiredMessage,
  onUnlocked,
  onLocked,
}) {
  const prefs = useAdminPrefs();
  const [unlockSession, setUnlockSession] = useState(() => getSession());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notice, setNotice] = useState("");

  const dialogRef = useRef(null);
  const pwdInputRef = useRef(null);
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  const lockList = useCallback(
    (msg = "") => {
      lock();
      setUnlockSession(null);
      if (msg) setNotice(msg);
      onLocked?.();
    },
    [lock, onLocked],
  );

  // Countdown tick & automatic lock after 2 hours
  useEffect(() => {
    if (!unlockSession) return undefined;

    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= unlockSession.expireMs) {
        lockList(expiredMessage);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [unlockSession, lockList, expiredMessage]);

  // Light-dismiss fallback for browsers without closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return undefined;

    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e) => {
      pressedOutside = outside(e);
    };
    const onUp = (e) => {
      if (pressedOutside && outside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const openUnlockDialog = useCallback(() => {
    setPassword("");
    setShowPwd(false);
    setPwdError("");
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => pwdInputRef.current?.focus());
    }
  }, []);

  const handleDialogClose = useCallback(() => {
    setPassword("");
    setShowPwd(false);
    setPwdError("");
  }, []);

  const handleUnlockSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (!password) {
        setPwdError("Veuillez saisir le mot de passe.");
        pwdInputRef.current?.focus();
        return;
      }

      setUnlocking(true);
      setPwdError("");
      try {
        const session = await unlock(password);
        onUnlocked?.();
        setUnlockSession(session);
        setNowMs(Date.now());
        setNotice(unlockedMessage);
        setPassword("");
        dialogRef.current?.close();
      } catch (err) {
        setPwdError(err?.message || "Mot de passe incorrect.");
        pwdInputRef.current?.focus();
      } finally {
        setUnlocking(false);
      }
    },
    [password, unlock, unlockedMessage, onUnlocked],
  );

  const msRemaining = unlockSession
    ? Math.max(0, unlockSession.expireMs - nowMs)
    : 0;
  const isUnlocked = Boolean(unlockSession && msRemaining > 0);
  const expiringSoon =
    isUnlocked && prefs.warnBeforeLockExpiry && msRemaining <= 60_000;

  return {
    unlockSession,
    msRemaining,
    isUnlocked,
    expiringSoon,
    notice,
    setNotice,
    dialogRef,
    pwdInputRef,
    password,
    setPassword,
    showPwd,
    setShowPwd,
    pwdError,
    setPwdError,
    unlocking,
    openUnlockDialog,
    handleDialogClose,
    handleUnlockSubmit,
    lockNow: () => lockList(lockedMessage),
  };
}
