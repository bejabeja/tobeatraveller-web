import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { userFacingError } from "@tobeatraveller/shared";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import Modal from "../../components/modal/Modal";
import Notice from "../../components/notice/Notice";
import { REOPEN_PARAM } from "../../hooks/useGoogleConfirmation";
import { GOOGLE_CONFIRM_INTENT, googleSignInUrl } from "../../services/auth";

const SETTINGS_PATH = "/settings";
// For an account with no password, the API turns down only a missing or run-out confirmation.
const BAD_REQUEST_STATUS = 400;

// Google stands in for the password an account made with it does not have.
const GoogleCheck = ({ isConfirmed, dialog }) => {
  const { t } = useTranslation();
  if (isConfirmed) return <Notice kind="done">{t("editProfile.confirmedWithGoogle")}</Notice>;
  return (
    <>
      <p>{t("editProfile.confirmWithGoogleDesc")}</p>
      <a className="btn btn--secondary" href={googleSignInUrl({ returnTo: `${SETTINGS_PATH}?${REOPEN_PARAM}=${dialog}`, intent: GOOGLE_CONFIRM_INTENT })}>
        {t("editProfile.confirmWithGoogle")}
      </a>
    </>
  );
};

// What a session alone is not enough for. `onConfirm` gets the password, or nothing when Google
// (`googleConfirmation`, only for an account with no password) is the one that vouches for them.
// `dialog` is its name, to open it again on the way back from Google.
const ConfirmIdentityDialog = ({ dialog, googleConfirmation, isReady = true, onConfirm, errorMessage, children, ...modalProps }) => {
  const { t } = useTranslation();
  const { control, watch, getValues } = useForm({ defaultValues: { currentPassword: "" } });
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const isIdentified = googleConfirmation ? googleConfirmation.isConfirmed : Boolean(watch("currentPassword"));

  const confirm = async () => {
    setError(null);
    setIsSending(true);
    try {
      await onConfirm(getValues("currentPassword"));
    } catch (failure) {
      // It lasted a few minutes and the dialog stayed open: asked for again, saying why.
      if (googleConfirmation && failure?.status === BAD_REQUEST_STATUS) {
        googleConfirmation.forget();
        setError(t("editProfile.googleConfirmExpired"));
      } else {
        setError(userFacingError(t, failure, errorMessage));
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal {...modalProps} isOpen onConfirm={confirm} loading={isSending} confirmDisabled={!isReady || !isIdentified}>
      <div className="settings__dialog">
        {children}
        {googleConfirmation
          ? <GoogleCheck isConfirmed={googleConfirmation.isConfirmed} dialog={dialog} />
          : <PasswordInputForm name="currentPassword" label={t("editProfile.currentPasswordLabel")} control={control} autoComplete="current-password" />}
        {error && <Notice kind="error">{error}</Notice>}
      </div>
    </Modal>
  );
};

export default ConfirmIdentityDialog;
