import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import {
  IoArrowBackOutline, IoChevronForward, IoCloudDownloadOutline, IoDownloadOutline, IoDocumentTextOutline, IoMailOutline,
  IoNotificationsOutline, IoPersonOutline, IoSparklesOutline, IoWarningOutline,
} from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import {
  APP_LANGUAGES, changeUnverifiedEmail, fetchNotificationPreferences, PASSWORD_MIN_LENGTH, toAppLanguage, userFacingError,
  updateNotificationPreferences,
} from "@tobeatraveller/shared";
import i18n from "../../i18n";
import { useGoBack } from "../../hooks/useGoBack";
import SelectMenu from "../../components/form/SelectMenu";
import Modal from "../../components/modal/Modal";
import PageSkeleton from "../../components/pageSkeleton/PageSkeleton";
import BlockedPeopleSection from "./BlockedPeopleSection";
import { REOPEN_COOKIE_PREFERENCES_EVENT } from "../../utils/analytics";
import { changePassword, deleteMyAccount, exportMyData } from "../../services/users";
import { GOOGLE_CONFIRM_INTENT, GOOGLE_RESULT_PARAM, GOOGLE_RESULTS, googleSignInUrl } from "../../services/auth";
import { logoutUser } from "../../store/auth/authActions";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { setUserInfo } from "../../store/user/userInfoActions";
import { selectMe, selectMeLoading } from "../../store/user/userInfoSelectors";
import "../../components/modal/Modal.scss";
import "../profile/EditProfile.scss";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import AddToHomeScreenSteps from "../../components/installApp/AddToHomeScreenSteps";
import { INSTALL_MODES, useInstallApp } from "../../hooks/useInstallApp";
import "./Settings.scss";

const HOME_PATH = "/";
const SETTINGS_PATH = "/settings";
// Which dialog to open again once back from confirming with Google.
const REOPEN_PARAM = "open";
const REOPENABLE = { delete: "delete", export: "export" };
// As long as the API takes the confirmation (GOOGLE_IDENTITY_CONFIRMATION_LIFETIME_MS); kept for
// the tab, so reloading the page does not ask for it again.
const GOOGLE_CONFIRMATION_LIFETIME_MS = 5 * 60 * 1000;
const GOOGLE_CONFIRMED_KEY = "googleConfirmed";
// For an account with no password, the API turns down only a missing or run-out confirmation.
const BAD_REQUEST_STATUS = 400;

// Until when the account has it; another account signed in later on the same tab has nothing.
const readGoogleConfirmedUntil = (userId) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(GOOGLE_CONFIRMED_KEY));
    return saved?.userId === userId ? Number(saved.until) || 0 : 0;
  } catch {
    return 0;
  }
};
const INSTALL_HINT_KEYS = {
  [INSTALL_MODES.INSTALLED]: "installApp.installedHint",
  [INSTALL_MODES.NOT_OFFERED]: "installApp.notOfferedHint",
};
const NOTIFICATION_PREFERENCE_TOGGLES = [
  { key: "notifyOnComment", labelKey: "settings.notifyOnComment" },
  { key: "notifyOnLike", labelKey: "settings.notifyOnLike" },
  { key: "notifyOnFollow", labelKey: "settings.notifyOnFollow" },
  { key: "notifyOnFriendStamps", labelKey: "settings.notifyOnFriendStamps" },
  { key: "notifyOnTripReminders", labelKey: "settings.notifyOnTripReminders" },
  { key: "notifyOnMaintenance", labelKey: "settings.notifyOnMaintenance" },
];

// Every setting that opens or does something: a full-width row with its
// name, an optional line under it, and a chevron. `as` makes it a link.
const SettingsActionRow = ({ as: Component = "button", label, hint, danger = false, ...props }) => (
  <Component
    {...(Component === "button" ? { type: "button" } : {})}
    className={`settings__row settings__row--action${danger ? " settings__row--danger" : ""}`}
    {...props}
  >
    <span className="settings__row-text">
      <span className="settings__row-label">{label}</span>
      {hint && <span className="settings__row-hint">{hint}</span>}
    </span>
    <IoChevronForward className="settings__row-chevron" aria-hidden="true" />
  </Component>
);

// For an account made with Google that has no password: Google stands in for it.
const GoogleIdentityCheck = ({ confirmed, reopen }) => {
  const { t } = useTranslation();
  if (confirmed) return <p className="settings__google-confirmed" role="status">{t("editProfile.confirmedWithGoogle")}</p>;
  return (
    <div className="settings__google-check">
      <p className="modal__description">{t("editProfile.confirmWithGoogleDesc")}</p>
      <a className="settings__google-confirm" href={googleSignInUrl({ returnTo: `${SETTINGS_PATH}?${REOPEN_PARAM}=${reopen}`, intent: GOOGLE_CONFIRM_INTENT })}>
        {t("editProfile.confirmWithGoogle")}
      </a>
    </div>
  );
};

const Settings = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("settings.title") });
  const { mode: installMode, canInstall, install, installSteps, closeInstallSteps } = useInstallApp();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const goBack = useGoBack(HOME_PATH);
  const meDetail = useSelector(selectMe);
  const meLoading = useSelector(selectMeLoading);
  const authUser = useSelector(selectAuthUser);
  const userMe = meDetail ?? authUser;
  const withoutPassword = meDetail?.hasPassword === false;
  const [searchParams, setSearchParams] = useSearchParams();
  const googleResult = searchParams.get(GOOGLE_RESULT_PARAM);
  const reopen = searchParams.get(REOPEN_PARAM);
  const [googleConfirmedUntil, setGoogleConfirmedUntil] = useState(() => readGoogleConfirmedUntil(authUser?.id));
  const confirmedWithGoogle = googleConfirmedUntil > Date.now();
  const handledGoogleResultRef = useRef(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportPassword, setExportPassword] = useState("");
  const [exportError, setExportError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState(null);
  const [preferencesFailed, setPreferencesFailed] = useState(false);
  const [updatingPreferenceKey, setUpdatingPreferenceKey] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [isChangingEmail, setIsChangingEmail] = useState(false);

  const currentLang = toAppLanguage(i18n.language);

  // Back from confirming with Google: the dialog it was asked from opens again. Said once, even
  // where React runs the effect twice (development), and the marks leave the address.
  useEffect(() => {
    if (!googleResult || handledGoogleResultRef.current === googleResult) return;
    handledGoogleResultRef.current = googleResult;
    if (googleResult === GOOGLE_RESULTS.confirmed) {
      const until = Date.now() + GOOGLE_CONFIRMATION_LIFETIME_MS;
      sessionStorage.setItem(GOOGLE_CONFIRMED_KEY, JSON.stringify({ userId: authUser?.id, until }));
      setGoogleConfirmedUntil(until);
      toast.success(t("editProfile.confirmedWithGoogle"));
    } else if (googleResult === GOOGLE_RESULTS.failed) {
      toast.error(t("editProfile.googleConfirmFailed"));
    }
    if (reopen === REOPENABLE.delete) setShowDeleteModal(true);
    if (reopen === REOPENABLE.export) setShowExportModal(true);
    setSearchParams((params) => {
      params.delete(GOOGLE_RESULT_PARAM);
      params.delete(REOPEN_PARAM);
      return params;
    }, { replace: true });
  }, [googleResult, reopen, setSearchParams, t, authUser?.id]);

  const identityMissing = (password) => (withoutPassword ? !confirmedWithGoogle : !password);
  // Once the API no longer takes the confirmation (it lasted a few minutes and the dialog stayed
  // open), it is asked for again, saying why instead of asking for a password there is none of.
  const googleConfirmationRefused = (error) => withoutPassword && error?.status === BAD_REQUEST_STATUS;
  const forgetGoogleConfirmation = () => {
    sessionStorage.removeItem(GOOGLE_CONFIRMED_KEY);
    setGoogleConfirmedUntil(0);
  };

  useEffect(() => {
    if (authUser?.id && !meDetail && !meLoading) dispatch(setUserInfo(authUser.id));
  }, [authUser?.id, meDetail, meLoading, dispatch]);

  const loadNotificationPreferences = () => {
    setPreferencesFailed(false);
    fetchNotificationPreferences()
      .then(setNotificationPreferences)
      .catch(() => setPreferencesFailed(true));
  };

  useEffect(() => {
    loadNotificationPreferences();
  }, []);

  if (!userMe) return <PageSkeleton />;

  const openExportModal = () => {
    setExportPassword("");
    setExportError("");
    setShowExportModal(true);
  };

  const handleExportData = async () => {
    setExportError("");
    setIsExporting(true);
    try {
      const blob = await exportMyData(exportPassword);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tobeatraveller-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
      setShowExportModal(false);
    } catch (error) {
      if (googleConfirmationRefused(error)) {
        forgetGoogleConfirmation();
        setExportError(t("editProfile.googleConfirmExpired"));
      } else {
        setExportError(userFacingError(t, error, t("errors.exportDataFailed")));
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleTogglePreference = async (key) => {
    const previousValue = notificationPreferences[key];
    setUpdatingPreferenceKey(key);
    setNotificationPreferences({ ...notificationPreferences, [key]: !previousValue });
    try {
      const updated = await updateNotificationPreferences({ [key]: !previousValue });
      setNotificationPreferences(updated);
    } catch {
      setNotificationPreferences({ ...notificationPreferences, [key]: previousValue });
      toast.error(t("errors.notificationPreferencesUpdateFailed"));
    } finally {
      setUpdatingPreferenceKey(null);
    }
  };

  const closePasswordModal = () => {
    setShowPasswordModal(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordError("");
  };

  const closeEmailModal = () => {
    setShowEmailModal(false);
    setNewEmail("");
    setEmailPassword("");
    setEmailError("");
  };

  const handleChangeEmail = async () => {
    setEmailError("");
    setIsChangingEmail(true);
    try {
      const email = newEmail.trim();
      await changeUnverifiedEmail({ email, currentPassword: emailPassword });
      dispatch(setUserInfo(userMe.id));
      toast.success(t("emailVerification.changed", { email }));
      closeEmailModal();
    } catch (err) {
      setEmailError(userFacingError(t, err, t("errors.somethingWrong")));
    } finally {
      setIsChangingEmail(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword.trim().length < PASSWORD_MIN_LENGTH) {
      setPasswordError(t("errors.passwordMin"));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(t("errors.passwordsDontMatch"));
      return;
    }
    setPasswordError("");
    setIsChangingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      toast.success(t("editProfile.passwordChanged"));
      closePasswordModal();
    } catch (err) {
      setPasswordError(userFacingError(t, err, t("errors.changePasswordFailed")));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmInput !== userMe?.username || identityMissing(deletePassword)) return;
    setDeleteError("");
    setIsDeleting(true);
    try {
      await deleteMyAccount(deletePassword);
      dispatch(logoutUser());
      toast.success(t("editProfile.accountDeleted"), DELETION_TOAST_OPTIONS);
      navigate("/");
    } catch (error) {
      if (googleConfirmationRefused(error)) {
        forgetGoogleConfirmation();
        setDeleteError(t("editProfile.googleConfirmExpired"));
      } else {
        setDeleteError(userFacingError(t, error, t("errors.deleteAccountFailed")));
      }
      setIsDeleting(false);
    }
  };

  return (
    <div className="ep">
      {/* Sticky header */}
      <header className="ep__header">
        <button type="button" className="ep__back" onClick={goBack} aria-label={t("common.back")}>
          <IoArrowBackOutline />
        </button>
        <h1 className="ep__title">{t("settings.title")}</h1>
        <div style={{ width: 60 }} />
      </header>

      <div className="ep__body">
        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoPersonOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.account")}</h2>
          </div>
          <div className="settings__rows">
            {/* What others see is edited in another page: reachable from here too. */}
            {authUser?.id && (
              <SettingsActionRow
                as={Link}
                to={`/profile/edit/${authUser.id}`}
                label={t("profile.editProfile")}
                hint={t("settings.editProfileHint")}
              />
            )}
            <div className="settings__row">
              <span className="settings__row-label">{t("auth.emailLabel")}</span>
              {userMe?.email
                ? <span className="settings__row-value">{userMe.email}</span>
                : <span className="skeleton skeleton--text settings__value-skeleton" />}
            </div>
            {meDetail?.emailVerified === false && (
              <SettingsActionRow label={t("emailVerification.changeLink")} onClick={() => setShowEmailModal(true)} />
            )}
            <div className="settings__row">
              <span className="settings__row-label">{t("settings.language")}</span>
              <SelectMenu
                variant="compact"
                className="settings__select"
                ariaLabel={t("settings.language")}
                options={APP_LANGUAGES.map(({ code, flag, name }) => ({ value: code, label: `${flag} ${name}` }))}
                value={currentLang}
                onChange={(code) => i18n.changeLanguage(code)}
              />
            </div>
            {withoutPassword ? (
              <SettingsActionRow as={Link} to="/forgot-password" label={t("editProfile.setPassword")} hint={t("editProfile.setPasswordHint")} />
            ) : (
              <SettingsActionRow label={t("editProfile.changePassword")} onClick={() => setShowPasswordModal(true)} />
            )}
          </div>
        </section>

        {/* Always here, so whoever looks for it learns why it cannot be installed on this browser. */}
        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoDownloadOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("installApp.settingsSection")}</h2>
          </div>
          <div className="settings__rows">
            {canInstall ? (
              <SettingsActionRow label={t("installApp.title")} hint={t("installApp.desc")} onClick={install} />
            ) : (
              <div className="settings__row">
                <span className="settings__row-text">
                  <span className="settings__row-label">{t("installApp.title")}</span>
                  <span className="settings__row-hint">
                    {t(INSTALL_HINT_KEYS[installMode] ?? "installApp.unavailableHint")}
                  </span>
                </span>
              </div>
            )}
          </div>
          <AddToHomeScreenSteps platform={installSteps} onClose={closeInstallSteps} />
        </section>

        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoSparklesOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.plan")}</h2>
          </div>
          <div className="settings__rows">
            <SettingsActionRow as={Link} to="/subscription" label={t("settings.plan")} />
            <SettingsActionRow as={Link} to="/invite" label={t("settings.inviteFriends")} />
          </div>
        </section>

        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoNotificationsOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.notifications")}</h2>
          </div>
          {preferencesFailed && (
            <div className="settings__rows">
              <div className="settings__row">
                <span className="settings__row-label">{t("errors.notificationPreferencesLoadFailed")}</span>
                <button type="button" className="btn btn--secondary" onClick={loadNotificationPreferences}>
                  {t("common.retry")}
                </button>
              </div>
            </div>
          )}
          {!notificationPreferences && !preferencesFailed && (
            // The same rows with their labels, so the section does not open up when they arrive.
            <div className="settings__rows" aria-busy="true">
              {NOTIFICATION_PREFERENCE_TOGGLES.map(({ key, labelKey }) => (
                <div className="settings__row" key={key}>
                  <span className="settings__row-label">{t(labelKey)}</span>
                  <span className="skeleton ep__toggle" />
                </div>
              ))}
            </div>
          )}
          {notificationPreferences && (
            <div className="settings__rows">
              {NOTIFICATION_PREFERENCE_TOGGLES.map(({ key, labelKey }) => (
                <label className="settings__row" key={key}>
                  <span className="settings__row-label">{t(labelKey)}</span>
                  <span className="ep__toggle">
                    <input
                      type="checkbox"
                      role="switch"
                      checked={notificationPreferences[key]}
                      disabled={updatingPreferenceKey === key}
                      onChange={() => handleTogglePreference(key)}
                    />
                    <span className="ep__toggle-slider" />
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>

        <BlockedPeopleSection />

        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoCloudDownloadOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.yourData")}</h2>
          </div>
          <div className="settings__rows">
            <SettingsActionRow
              label={t("editProfile.downloadData")}
              hint={t("editProfile.yourDataDesc")}
              onClick={openExportModal}
            />
          </div>
        </section>

        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoMailOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.help")}</h2>
          </div>
          <div className="settings__rows">
            <SettingsActionRow
              as={Link}
              to="/contact"
              label={t("settings.contactUs")}
              hint={t("settings.contactUsHint")}
            />
          </div>
        </section>

        <section className="ep__section settings__group">
          <div className="ep__section-heading">
            <IoDocumentTextOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.legal")}</h2>
          </div>
          <div className="settings__rows">
            <SettingsActionRow as={Link} to="/terms" label={t("auth.termsOfService")} />
            <SettingsActionRow as={Link} to="/privacy-policy" label={t("auth.privacyPolicy")} />
            <SettingsActionRow
              label={t("footer.cookiePreferences")}
              onClick={() => window.dispatchEvent(new Event(REOPEN_COOKIE_PREFERENCES_EVENT))}
            />
          </div>
        </section>

        <section className="ep__section settings__group settings__group--danger">
          <div className="ep__section-heading">
            <IoWarningOutline aria-hidden="true" />
            <h2 className="ep__section-label">{t("settings.dangerZone")}</h2>
          </div>
          <div className="settings__rows">
            <SettingsActionRow
              danger
              label={t("editProfile.deleteAccount")}
              hint={t("editProfile.dangerZoneDesc")}
              onClick={() => { setDeleteConfirmInput(""); setDeletePassword(""); setDeleteError(""); setShowDeleteModal(true); }}
            />
          </div>
        </section>
      </div>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteAccount}
        loading={isDeleting}
        loadingText={t("editProfile.deleting")}
        confirmDisabled={deleteConfirmInput !== userMe?.username || identityMissing(deletePassword)}
        title={t("editProfile.deleteAccountModal")}
        confirmText={t("editProfile.deleteAccount")}
        type="danger"
      >
        <p className="modal__description">
          <Trans i18nKey="editProfile.deleteAccountDesc" values={{ username: userMe?.username }}>
            This will permanently delete your account and all your data. Type <strong>{{ username: userMe?.username }}</strong> to confirm.
          </Trans>
        </p>
        <div className="modal__input-wrap">
          <input
            id="delete-confirm-input"
            className="ep__modal-input"
            type="text"
            aria-label={t("editProfile.deleteAccountConfirmLabel")}
            placeholder={userMe?.username}
            value={deleteConfirmInput}
            onChange={(e) => setDeleteConfirmInput(e.target.value)}
            autoFocus
          />
        </div>
        {withoutPassword ? <GoogleIdentityCheck confirmed={confirmedWithGoogle} reopen={REOPENABLE.delete} /> : (
          <div className="modal__input-wrap">
            <input
              id="delete-password-input"
              className="ep__modal-input"
              type="password"
              aria-label={t("editProfile.currentPasswordLabel")}
              placeholder={t("editProfile.currentPasswordLabel")}
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </div>
        )}
        {deleteError && <p className="ep__error" role="alert">{deleteError}</p>}
      </Modal>

      <Modal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        onConfirm={handleExportData}
        loading={isExporting}
        loadingText={t("common.loading")}
        confirmDisabled={identityMissing(exportPassword)}
        title={t("editProfile.downloadData")}
        description={withoutPassword ? undefined : t("editProfile.downloadDataPasswordDesc")}
        confirmText={t("editProfile.downloadData")}
      >
        {withoutPassword ? <GoogleIdentityCheck confirmed={confirmedWithGoogle} reopen={REOPENABLE.export} /> : (
          <div className="modal__input-wrap">
            <input
              id="export-password-input"
              className="ep__modal-input"
              type="password"
              aria-label={t("editProfile.currentPasswordLabel")}
              placeholder={t("editProfile.currentPasswordLabel")}
              autoComplete="current-password"
              value={exportPassword}
              onChange={(e) => setExportPassword(e.target.value)}
              autoFocus
            />
          </div>
        )}
        {exportError && <p className="ep__error" role="alert">{exportError}</p>}
      </Modal>

      <Modal
        isOpen={showEmailModal}
        onClose={closeEmailModal}
        onConfirm={handleChangeEmail}
        loading={isChangingEmail}
        loadingText={t("emailVerification.saving")}
        confirmDisabled={!newEmail.trim() || !emailPassword}
        title={t("emailVerification.changeTitle")}
        description={t("emailVerification.changeDesc")}
        confirmText={t("emailVerification.save")}
      >
        <div className="modal__input-wrap">
          <input
            id="new-email-input"
            className="ep__modal-input"
            type="email"
            aria-label={t("emailVerification.newEmailLabel")}
            placeholder={t("emailVerification.newEmailLabel")}
            autoComplete="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            autoFocus
          />
        </div>
        <div className="modal__input-wrap">
          <input
            id="email-password-input"
            className="ep__modal-input"
            type="password"
            aria-label={t("emailVerification.passwordLabel")}
            placeholder={t("emailVerification.passwordLabel")}
            autoComplete="current-password"
            value={emailPassword}
            onChange={(e) => setEmailPassword(e.target.value)}
          />
        </div>
        {emailError && <p className="ep__error">{emailError}</p>}
      </Modal>

      <Modal
        isOpen={showPasswordModal}
        onClose={closePasswordModal}
        onConfirm={handleChangePassword}
        loading={isChangingPassword}
        loadingText={t("editProfile.changingPassword")}
        confirmDisabled={!currentPassword || !newPassword || !confirmNewPassword}
        title={t("editProfile.changePasswordModal")}
        confirmText={t("editProfile.changePassword")}
      >
        <div className="modal__input-wrap">
          <input
            id="current-password-input"
            className="ep__modal-input"
            type="password"
            aria-label={t("editProfile.currentPasswordLabel")}
            placeholder={t("editProfile.currentPasswordLabel")}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoFocus
          />
        </div>
        <div className="modal__input-wrap">
          <input
            id="new-password-input"
            className="ep__modal-input"
            type="password"
            aria-label={t("editProfile.newPasswordLabel")}
            placeholder={t("editProfile.newPasswordLabel")}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div className="modal__input-wrap">
          <input
            id="confirm-new-password-input"
            className="ep__modal-input"
            type="password"
            aria-label={t("editProfile.confirmNewPasswordLabel")}
            placeholder={t("editProfile.confirmNewPasswordLabel")}
            autoComplete="new-password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
          />
        </div>
        {passwordError && <p className="ep__error">{passwordError}</p>}
      </Modal>
    </div>
  );
};

export default Settings;
