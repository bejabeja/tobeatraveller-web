import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { PUSH_STATUSES, useWebPush } from "../../hooks/useWebPush";
import SettingsSwitch from "./SettingsSwitch";
import { SettingsActionRow, SettingsRow } from "./SettingsRows";

// Pushes on this browser. When they cannot be turned on here, it says why and what to do.
const PushSetting = ({ pushEnabled, onTurnedOn, onInstall }) => {
  const { t } = useTranslation();
  const { status, turnOn, turnOff } = useWebPush();
  const [busy, setBusy] = useState(false);
  const label = t("webPush.setting");

  if (status === PUSH_STATUSES.UNKNOWN) return null;
  if (status === PUSH_STATUSES.NEEDS_INSTALL) {
    return <SettingsActionRow label={label} hint={t("webPush.installText")} onClick={onInstall} />;
  }
  if (status === PUSH_STATUSES.UNSUPPORTED) return <SettingsRow label={label} hint={t("webPush.unsupported")} />;
  if (status === PUSH_STATUSES.BLOCKED) return <SettingsRow label={label} hint={t("webPush.blocked")} />;

  const isOn = status === PUSH_STATUSES.ON && pushEnabled;

  const toggle = async () => {
    setBusy(true);
    try {
      if (isOn) await turnOff();
      else if (await turnOn() === PUSH_STATUSES.ON) onTurnedOn();
    } catch {
      toast.error(t("webPush.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsRow as="label" label={label} hint={t("webPush.settingHint")}>
      <SettingsSwitch checked={isOn} disabled={busy} onChange={toggle} />
    </SettingsRow>
  );
};

export default PushSetting;
