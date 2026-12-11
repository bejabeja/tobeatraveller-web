import { useTranslation } from "react-i18next";
import Modal from "./Modal";

const DiscardChangesModal = ({ isOpen, onKeepEditing, onDiscard }) => {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onKeepEditing}
      onConfirm={onDiscard}
      title={t("editProfile.discardChanges")}
      description={t("editProfile.discardChangesDesc")}
      confirmText={t("common.discard")}
      type="danger"
    />
  );
};

export default DiscardChangesModal;
