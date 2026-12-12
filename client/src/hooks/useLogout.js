import { createElement, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import Modal from "../components/modal/Modal";
import { useOutbox } from "../offline/useOutbox";
import { logoutUser } from "../store/auth/authActions.js";

// One click, without asking, unless something saved without a connection has not been sent
// yet: signing out throws it away, so only then does it ask first.
export const useLogout = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { changes } = useOutbox();
  const [confirming, setConfirming] = useState(false);

  const logoutNow = useCallback(async () => {
    setConfirming(false);
    await dispatch(logoutUser());
    navigate("/");
  }, [dispatch, navigate]);

  const logout = useCallback(() => {
    if (changes.length > 0) {
      setConfirming(true);
      return Promise.resolve();
    }
    return logoutNow();
  }, [changes.length, logoutNow]);

  const logoutConfirmation = createElement(Modal, {
    isOpen: confirming,
    onClose: () => setConfirming(false),
    onConfirm: logoutNow,
    title: t("auth.logout"),
    description: t("offline.logoutLosesChanges", { count: changes.length }),
    confirmText: t("auth.logout"),
    type: "danger",
  });

  return { logout, logoutConfirmation };
};
