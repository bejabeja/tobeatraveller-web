import { useTranslation } from "react-i18next";
import { IoEllipsisVertical, IoShareOutline } from "react-icons/io5";
import Sheet from "../sheet/Sheet";
import "./AddToHomeScreenSteps.scss";

const PLATFORM_STEPS = {
  apple: {
    titleKey: "installApp.appleTitle",
    steps: [
      ["installApp.appleStepShare", "installApp.appleStepShareHint"],
      ["installApp.appleStepAdd", "installApp.appleStepAddHint"],
      ["installApp.appleStepConfirm", "installApp.stepConfirmHint"],
    ],
    ButtonIcon: IoShareOutline,
    buttonLooksKey: "installApp.appleShareLooks",
  },
  android: {
    titleKey: "installApp.androidTitle",
    steps: [
      ["installApp.androidStepMenu", "installApp.androidStepMenuHint"],
      ["installApp.androidStepAdd"],
      ["installApp.androidStepConfirm", "installApp.stepConfirmHint"],
    ],
    ButtonIcon: IoEllipsisVertical,
    buttonLooksKey: "installApp.androidMenuLooks",
  },
};

// Where the browser cannot install it by itself: how to add it from its own menu.
// `platform` is "apple" or "android"; nothing is shown without one.
const AddToHomeScreenSteps = ({ platform, onClose }) => {
  const { t } = useTranslation();
  if (!platform) return null;
  const { titleKey, steps, ButtonIcon, buttonLooksKey } = PLATFORM_STEPS[platform];

  return (
    <Sheet title={t(titleKey)} onClose={onClose}>
      <div className="add-to-home__intro">
        <img src="/logo-mark.svg" alt="" width="48" height="48" />
        <p>{t("installApp.subtitle")}</p>
      </div>
      <ol className="add-to-home__steps">
        {steps.map(([stepKey, hintKey]) => (
          <li key={stepKey} className="add-to-home__step">
            <div>
              <p className="add-to-home__step-title">{t(stepKey)}</p>
              {hintKey && <p className="add-to-home__step-hint">{t(hintKey)}</p>}
            </div>
          </li>
        ))}
      </ol>
      <p className="add-to-home__button">
        <ButtonIcon aria-hidden="true" /> {t(buttonLooksKey)}
      </p>
      <button type="button" className="btn btn--secondary add-to-home__dismiss" onClick={onClose}>{t("installApp.dismiss")}</button>
    </Sheet>
  );
};

export default AddToHomeScreenSteps;
