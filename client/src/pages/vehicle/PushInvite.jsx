import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoNotificationsOutline } from "react-icons/io5";
import EmptyState from "../../components/emptyState/EmptyState";
import AddToHomeScreenSteps from "../../components/installApp/AddToHomeScreenSteps";
import { useInstallApp } from "../../hooks/useInstallApp";
import { PUSH_STATUSES } from "../../hooks/useWebPush";

const INSPECTION_KIND = "itv";

// Offered once, right after the first reminder, when it is clear what the pushes are for.
// On an iPhone they only work from the home screen, so that is what is offered there.
const PushInvite = ({ kind, status, turnOn, onDone }) => {
  const { t } = useTranslation();
  const { install, installSteps, closeInstallSteps } = useInstallApp();
  const [turningOn, setTurningOn] = useState(false);
  const needsInstall = status === PUSH_STATUSES.NEEDS_INSTALL;

  // Closing the browser's question without an answer leaves the offer in place.
  const accept = async () => {
    setTurningOn(true);
    try {
      const result = await turnOn();
      if (result === PUSH_STATUSES.OFF) return;
      if (result === PUSH_STATUSES.ON) toast.success(t("webPush.turnedOn"));
      else toast.error(t("webPush.blocked"));
      onDone();
    } catch {
      toast.error(t("webPush.failed"));
    } finally {
      setTurningOn(false);
    }
  };

  return (
    <div className="vehicle__push">
      <EmptyState
        Icon={IoNotificationsOutline}
        title={t(kind === INSPECTION_KIND ? "webPush.askInspection" : "webPush.ask")}
        text={t(needsInstall ? "webPush.installText" : "webPush.text")}
      >
        <button type="button" className="btn btn--primary" onClick={needsInstall ? install : accept} disabled={turningOn}>
          {t(needsInstall ? "webPush.install" : "webPush.turnOn")}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onDone}>{t("webPush.notNow")}</button>
      </EmptyState>
      <AddToHomeScreenSteps platform={installSteps} onClose={closeInstallSteps} />
    </div>
  );
};

export default PushInvite;
