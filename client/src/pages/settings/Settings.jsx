import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ADMIN_ROLES, APP_LANGUAGES, selectBillingConfirmedOff, toAppLanguage } from "@tobeatraveller/shared";
import SelectMenu from "../../components/form/SelectMenu";
import AddToHomeScreenSteps from "../../components/installApp/AddToHomeScreenSteps";
import PageHeader from "../../components/pageHeader/PageHeader";
import PageSkeleton from "../../components/pageSkeleton/PageSkeleton";
import { useGoogleConfirmation } from "../../hooks/useGoogleConfirmation";
import { INSTALL_MODES, useInstallApp } from "../../hooks/useInstallApp";
import { useLogout } from "../../hooks/useLogout";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useIsPhone } from "../../hooks/useScreen";
import i18n from "../../i18n";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { setUserInfo } from "../../store/user/userInfoActions";
import { selectMe, selectMeLoading } from "../../store/user/userInfoSelectors";
import { REOPEN_COOKIE_PREFERENCES_EVENT } from "../../utils/analytics";
import { INTERNAL_PANEL_PATH } from "../../utils/internalPanelPath";
import BlockedPeopleSheet from "./BlockedPeopleSheet";
import ChangeEmailDialog from "./ChangeEmailDialog";
import ChangePasswordDialog from "./ChangePasswordDialog";
import DeleteAccountDialog from "./DeleteAccountDialog";
import ExportDataDialog from "./ExportDataDialog";
import NotificationSettings from "./NotificationSettings";
import { SETTINGS_DIALOGS } from "./settingsDialogs";
import { SettingsActionRow, SettingsGroup, SettingsRow } from "./SettingsRows";
import "../../components/toolPage/ToolPage.scss";
import "./Settings.scss";

const HOME_PATH = "/";
const INSTALL_HINT_KEYS = {
  [INSTALL_MODES.INSTALLED]: "installApp.installedHint",
  [INSTALL_MODES.NOT_OFFERED]: "installApp.notOfferedHint",
};

const Settings = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("settings.title") });
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const meLoading = useSelector(selectMeLoading);
  const authUser = useSelector(selectAuthUser);
  const isBetaFree = useSelector(selectBillingConfirmedOff);
  const isPhone = useIsPhone();
  const { mode: installMode, canInstall, install, installSteps, closeInstallSteps } = useInstallApp();
  const { logout, logoutConfirmation } = useLogout();
  const [openDialog, setOpenDialog] = useState(null);
  const googleConfirmation = useGoogleConfirmation(authUser?.id, setOpenDialog);
  const closeDialog = useCallback(() => setOpenDialog(null), []);

  const userMe = meDetail ?? authUser;
  const withoutPassword = meDetail?.hasPassword === false;
  const identity = { googleConfirmation: withoutPassword ? googleConfirmation : null, onClose: closeDialog };

  useEffect(() => {
    if (authUser?.id && !meDetail && !meLoading) dispatch(setUserInfo(authUser.id));
  }, [authUser?.id, meDetail, meLoading, dispatch]);

  if (!userMe) return <PageSkeleton />;

  return (
    <div className="settings inner-page section__container">
      <PageHeader title={t("settings.title")} backTo={HOME_PATH} />

      <div className="tool-columns settings__columns">
        <div className="tool-columns__main">
          <SettingsGroup title={t("settings.account")}>
            <SettingsActionRow as={Link} to={`/profile/edit/${userMe.id}`} label={t("profile.editProfile")} hint={t("settings.editProfileHint")} />
            <SettingsRow label={t("auth.emailLabel")}>
              {userMe.email
                ? <span className="settings__row-value" data-private>{userMe.email}</span>
                : <span className="skeleton skeleton--text settings__value-skeleton" />}
            </SettingsRow>
            {meDetail?.emailVerified === false && (
              <SettingsActionRow label={t("emailVerification.changeLink")} onClick={() => setOpenDialog(SETTINGS_DIALOGS.EMAIL)} />
            )}
            <SettingsRow label={t("settings.language")}>
              <SelectMenu
                variant="compact"
                className="settings__select"
                ariaLabel={t("settings.language")}
                options={APP_LANGUAGES.map(({ code, name }) => ({ value: code, label: name }))}
                value={toAppLanguage(i18n.language)}
                onChange={(code) => i18n.changeLanguage(code)}
              />
            </SettingsRow>
            {withoutPassword ? (
              <SettingsActionRow as={Link} to="/forgot-password" label={t("editProfile.setPassword")} hint={t("editProfile.setPasswordHint")} />
            ) : (
              <SettingsActionRow label={t("editProfile.changePassword")} onClick={() => setOpenDialog(SETTINGS_DIALOGS.PASSWORD)} />
            )}
          </SettingsGroup>

          <NotificationSettings onInstall={install} />
        </div>

        <div className="tool-columns__side">
          <SettingsGroup title={t("settings.app")}>
            {/* Always here, so whoever looks for it learns why it cannot be installed on this browser. */}
            {canInstall
              ? <SettingsActionRow label={t("installApp.title")} onClick={install} />
              : <SettingsRow label={t("installApp.title")} hint={t(INSTALL_HINT_KEYS[installMode] ?? "installApp.unavailableHint")} />}
            <SettingsActionRow as={Link} to="/subscription" label={t("settings.plans")} hint={isBetaFree ? t("settings.plansBetaHint") : undefined} />
            <SettingsActionRow as={Link} to="/invite" label={t("settings.inviteFriends")} />
          </SettingsGroup>

          <SettingsGroup title={t("settings.helpAndData")}>
            <SettingsActionRow as={Link} to="/contact" label={t("settings.contactUs")} />
            <SettingsActionRow label={t("editProfile.downloadData")} onClick={() => setOpenDialog(SETTINGS_DIALOGS.EXPORT)} />
            <SettingsActionRow label={t("settings.blockedPeople")} onClick={() => setOpenDialog(SETTINGS_DIALOGS.BLOCKED)} />
            <SettingsActionRow as={Link} to="/terms" label={t("legal.title")} />
            <SettingsActionRow
              label={t("footer.cookiePreferences")}
              onClick={() => window.dispatchEvent(new Event(REOPEN_COOKIE_PREFERENCES_EVENT))}
            />
          </SettingsGroup>

          {/* On a wider screen it is in the menu. */}
          {isPhone && ADMIN_ROLES.includes(userMe.role) && (
            <SettingsGroup title={t("settings.team")}>
              <SettingsActionRow as={Link} to={INTERNAL_PANEL_PATH} label={t("admin.dashboardTitle")} />
            </SettingsGroup>
          )}

          <SettingsGroup>
            {/* On a wider screen signing out is in the menu at the top. */}
            {isPhone && <SettingsActionRow label={t("auth.logout")} onClick={logout} />}
            <SettingsActionRow danger label={t("editProfile.deleteAccount")} onClick={() => setOpenDialog(SETTINGS_DIALOGS.DELETE)} />
          </SettingsGroup>
        </div>
      </div>

      <AddToHomeScreenSteps platform={installSteps} onClose={closeInstallSteps} />
      {logoutConfirmation}
      {openDialog === SETTINGS_DIALOGS.EMAIL && <ChangeEmailDialog userId={userMe.id} onClose={closeDialog} />}
      {openDialog === SETTINGS_DIALOGS.PASSWORD && <ChangePasswordDialog onClose={closeDialog} />}
      {openDialog === SETTINGS_DIALOGS.EXPORT && <ExportDataDialog {...identity} />}
      {openDialog === SETTINGS_DIALOGS.BLOCKED && <BlockedPeopleSheet onClose={closeDialog} />}
      {openDialog === SETTINGS_DIALOGS.DELETE && (
        <DeleteAccountDialog {...identity} onDownloadData={() => setOpenDialog(SETTINGS_DIALOGS.EXPORT)} />
      )}
    </div>
  );
};

export default Settings;
