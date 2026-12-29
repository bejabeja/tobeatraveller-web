import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { deleteMyAccount } from "../../services/users";
import { logoutUser } from "../../store/auth/authActions";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import ConfirmIdentityDialog from "./ConfirmIdentityDialog";
import { SETTINGS_DIALOGS } from "./settingsDialogs";

const DeleteAccountDialog = ({ googleConfirmation, onClose, onDownloadData }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const word = t("editProfile.deleteWord");

  const deleteAccount = async (password) => {
    await deleteMyAccount(password);
    dispatch(logoutUser());
    toast.success(t("editProfile.accountDeleted"), DELETION_TOAST_OPTIONS);
    navigate("/");
  };

  return (
    <ConfirmIdentityDialog
      dialog={SETTINGS_DIALOGS.DELETE}
      googleConfirmation={googleConfirmation}
      // A phone's keyboard starts with a capital and leaves a space after the word.
      isReady={typed.trim().toUpperCase() === word}
      onConfirm={deleteAccount}
      onClose={onClose}
      errorMessage={t("errors.deleteAccountFailed")}
      type="danger"
      title={t("editProfile.deleteAccountTitle")}
      confirmText={t("editProfile.deleteAccount")}
      loadingText={t("editProfile.deleting")}
    >
      <p>{t("editProfile.deleteAccountText")}</p>
      <p>
        {t("editProfile.deleteAccountKeep")}{" "}
        <button type="button" className="settings__text-link" onClick={onDownloadData}>{t("editProfile.downloadData")}</button>
      </p>
      <div className="input">
        <label htmlFor="delete-word" className="input__label">{t("editProfile.deleteTypeWord", { word })}</label>
        <input
          id="delete-word"
          type="text"
          className="input__field"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </div>
    </ConfirmIdentityDialog>
  );
};

export default DeleteAccountDialog;
