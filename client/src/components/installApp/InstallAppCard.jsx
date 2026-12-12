import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IoCloseOutline, IoDownloadOutline } from "react-icons/io5";
import { useInstallApp } from "../../hooks/useInstallApp";
import AddToHomeScreenSteps from "./AddToHomeScreenSteps";
import "./InstallAppCard.scss";

// On this device only: turned down here, it stays in Settings and the menu.
export const INSTALL_CARD_DISMISSED_KEY = "installAppCardDismissed";

const readDismissed = () => {
  try {
    return localStorage.getItem(INSTALL_CARD_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
};

// Offered on the home page where this browser can install it, until it is or "Not now" is tapped.
const InstallAppCard = () => {
  const { t } = useTranslation();
  const { canInstall, install, installSteps, closeInstallSteps } = useInstallApp();
  const [dismissed, setDismissed] = useState(readDismissed);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(INSTALL_CARD_DISMISSED_KEY, "1");
    } catch {
      // Private browsing without storage: hidden for this visit only.
    }
  };

  return (
    <>
      {canInstall && !dismissed && (
        <aside className="install-card" aria-labelledby="install-card-title">
          <IoDownloadOutline className="install-card__icon" aria-hidden="true" />
          <div className="install-card__text">
            <p id="install-card-title" className="install-card__title">{t("installApp.title")}</p>
            <p className="install-card__desc">{t("installApp.desc")}</p>
          </div>
          <button type="button" className="install-card__install" onClick={install}>{t("installApp.title")}</button>
          <button type="button" className="install-card__dismiss" onClick={dismiss} aria-label={t("installApp.dismiss")} title={t("installApp.dismiss")}>
            <IoCloseOutline aria-hidden="true" />
          </button>
        </aside>
      )}
      <AddToHomeScreenSteps platform={installSteps} onClose={closeInstallSteps} />
    </>
  );
};

export default InstallAppCard;
