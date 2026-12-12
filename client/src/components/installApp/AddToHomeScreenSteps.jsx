import { useTranslation } from "react-i18next";
import { IoShareOutline } from "react-icons/io5";
import Modal from "../modal/Modal";
import "./AddToHomeScreenSteps.scss";

const AddToHomeScreenSteps = ({ isOpen, onClose }) => {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onClose}
      title={t("installApp.appleTitle")}
      confirmText={t("installApp.appleDone")}
      hideCancel
    >
      <ol className="add-to-home-steps">
        <li>
          {t("installApp.appleStepShare")}
          <IoShareOutline className="add-to-home-steps__icon" aria-hidden="true" />
        </li>
        <li>{t("installApp.appleStepAdd")}</li>
        <li>{t("installApp.appleStepConfirm")}</li>
      </ol>
    </Modal>
  );
};

export default AddToHomeScreenSteps;
