import { useTranslation } from "react-i18next";
import { IoEllipsisVertical, IoShareOutline } from "react-icons/io5";
import Modal from "../modal/Modal";
import "./AddToHomeScreenSteps.scss";

// Where the browser cannot install it by itself: how to add it from its own menu.
// `platform` is "apple" or "android"; nothing is shown without one.
const AddToHomeScreenSteps = ({ platform, onClose }) => {
  const { t } = useTranslation();
  const isApple = platform === "apple";

  return (
    <Modal
      isOpen={Boolean(platform)}
      onClose={onClose}
      onConfirm={onClose}
      title={t(isApple ? "installApp.appleTitle" : "installApp.androidTitle")}
      confirmText={t("installApp.appleDone")}
      hideCancel
    >
      <ol className="add-to-home-steps">
        {isApple ? (
          <>
            <li>
              {t("installApp.appleStepShare")}
              <IoShareOutline className="add-to-home-steps__icon" aria-hidden="true" />
            </li>
            <li>{t("installApp.appleStepAdd")}</li>
            <li>{t("installApp.appleStepConfirm")}</li>
          </>
        ) : (
          <>
            <li>
              {t("installApp.androidStepMenu")}
              <IoEllipsisVertical className="add-to-home-steps__icon" aria-hidden="true" />
            </li>
            <li>{t("installApp.androidStepAdd")}</li>
            <li>{t("installApp.androidStepConfirm")}</li>
          </>
        )}
      </ol>
    </Modal>
  );
};

export default AddToHomeScreenSteps;
