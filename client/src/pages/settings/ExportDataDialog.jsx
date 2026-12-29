import { useTranslation } from "react-i18next";
import { exportMyData } from "../../services/users";
import ConfirmIdentityDialog from "./ConfirmIdentityDialog";
import { SETTINGS_DIALOGS } from "./settingsDialogs";

const FILE_NAME = "tobeatraveller-my-data.json";

const ExportDataDialog = ({ googleConfirmation, onClose }) => {
  const { t } = useTranslation();

  const download = async (password) => {
    const url = URL.createObjectURL(await exportMyData(password));
    const link = document.createElement("a");
    link.href = url;
    link.download = FILE_NAME;
    link.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  return (
    <ConfirmIdentityDialog
      dialog={SETTINGS_DIALOGS.EXPORT}
      googleConfirmation={googleConfirmation}
      onConfirm={download}
      onClose={onClose}
      errorMessage={t("errors.exportDataFailed")}
      title={t("editProfile.downloadData")}
      description={t("editProfile.yourDataDesc")}
      confirmText={t("editProfile.downloadData")}
      loadingText={t("common.loading")}
    />
  );
};

export default ExportDataDialog;
