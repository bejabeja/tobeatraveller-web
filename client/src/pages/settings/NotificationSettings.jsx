import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { fetchNotificationPreferences, updateNotificationPreferences } from "@tobeatraveller/shared";
import PushSetting from "./PushSetting";
import SettingsSwitch from "./SettingsSwitch";
import { SettingsGroup, SettingsRow } from "./SettingsRows";

const TOGGLES = [
  { key: "notifyOnComment", labelKey: "settings.notifyOnComment" },
  { key: "notifyOnLike", labelKey: "settings.notifyOnLike" },
  { key: "notifyOnFollow", labelKey: "settings.notifyOnFollow" },
  { key: "notifyOnFriendStamps", labelKey: "settings.notifyOnFriendStamps" },
  { key: "notifyOnTripReminders", labelKey: "settings.notifyOnTripReminders" },
  { key: "notifyOnMaintenance", labelKey: "settings.notifyOnMaintenance" },
];

const NotificationSettings = ({ onInstall }) => {
  const { t } = useTranslation();
  const [preferences, setPreferences] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [updatingKey, setUpdatingKey] = useState(null);

  const load = useCallback(() => {
    setLoadFailed(false);
    fetchNotificationPreferences()
      .then(setPreferences)
      .catch(() => setLoadFailed(true));
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (key) => {
    const previous = preferences;
    setUpdatingKey(key);
    setPreferences({ ...previous, [key]: !previous[key] });
    try {
      setPreferences(await updateNotificationPreferences({ [key]: !previous[key] }));
    } catch {
      setPreferences(previous);
      toast.error(t("errors.notificationPreferencesUpdateFailed"));
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <SettingsGroup title={t("settings.notifications")}>
      {loadFailed ? (
        <SettingsRow label={t("errors.notificationPreferencesLoadFailed")}>
          <button type="button" className="btn btn--secondary settings__retry" onClick={load}>{t("common.retry")}</button>
        </SettingsRow>
      ) : (
        <>
          {preferences && (
            <PushSetting
              pushEnabled={preferences.pushEnabled}
              onTurnedOn={() => setPreferences((current) => ({ ...current, pushEnabled: true }))}
              onInstall={onInstall}
            />
          )}
          {TOGGLES.map(({ key, labelKey }) => (
            // The rows are there from the start, so the group does not open up when the answers arrive.
            <SettingsRow key={key} as="label" label={t(labelKey)}>
              {preferences ? (
                <SettingsSwitch checked={Boolean(preferences[key])} disabled={updatingKey === key} onChange={() => toggle(key)} />
              ) : <span className="skeleton settings__toggle" />}
            </SettingsRow>
          ))}
        </>
      )}
    </SettingsGroup>
  );
};

export default NotificationSettings;
