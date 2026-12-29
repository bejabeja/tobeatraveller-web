import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { selectWebPushPublicKey, updateNotificationPreferences } from "@tobeatraveller/shared";
import { isAppleMobileDevice, isOpenedAsInstalledApp } from "../utils/installPrompt";
import { browserSupportsPush, getPushSubscription, PERMISSIONS, turnOffPush, turnOnPush } from "../utils/webPush";

export const PUSH_STATUSES = Object.freeze({
  // Not known yet, or the site has no pushes set up: nothing to offer.
  UNKNOWN: "unknown",
  UNSUPPORTED: "unsupported",
  // An iPhone only gets them with the site on its home screen.
  NEEDS_INSTALL: "needs-install",
  BLOCKED: "blocked",
  OFF: "off",
  ON: "on",
});

const readStatus = async () => {
  if (!browserSupportsPush()) {
    return isAppleMobileDevice() && !isOpenedAsInstalledApp() ? PUSH_STATUSES.NEEDS_INSTALL : PUSH_STATUSES.UNSUPPORTED;
  }
  if (Notification.permission === PERMISSIONS.DENIED) return PUSH_STATUSES.BLOCKED;
  return await getPushSubscription() ? PUSH_STATUSES.ON : PUSH_STATUSES.OFF;
};

// Pushes on this browser: whether they can be offered, and turning them on and off.
export const useWebPush = () => {
  const { i18n } = useTranslation();
  const publicKey = useSelector(selectWebPushPublicKey);
  const [status, setStatus] = useState(PUSH_STATUSES.UNKNOWN);

  const refresh = useCallback(async () => {
    const current = await readStatus();
    setStatus(current);
    return current;
  }, []);

  useEffect(() => {
    if (publicKey) refresh().catch(() => {});
  }, [publicKey, refresh]);

  const turnOn = async () => {
    const permission = await turnOnPush(publicKey, i18n.resolvedLanguage);
    if (permission === PERMISSIONS.GRANTED) {
      try {
        await updateNotificationPreferences({ pushEnabled: true });
      } catch (error) {
        // Off, as it is said to be, and ready to be tried again.
        await turnOffPush().catch(() => {});
        await refresh();
        throw error;
      }
    }
    return refresh();
  };

  const turnOff = async () => {
    await turnOffPush();
    return refresh();
  };

  return { status, turnOn, turnOff };
};
