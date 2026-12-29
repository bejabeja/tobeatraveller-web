import { useTranslation } from "react-i18next";
import { IoPencilOutline } from "react-icons/io5";
import { getStepCfg, MOODS } from "./experienceSteps";

const EditableStep = ({ step, isLast, onEdit }) => {
  const { t } = useTranslation();
  const cfg  = getStepCfg(step.category);
  return (
    <div className="cexp-step">
      <div className="cexp-step__track">
        <div className="cexp-step__dot" style={{ background: cfg.color }}>
          <cfg.Icon size={13} color="#fff" />
        </div>
        {!isLast && <div className="cexp-step__line" />}
      </div>
      <button type="button" className="cexp-step__body" onClick={onEdit}>
        <div className="cexp-step__meta">
          <span className="cexp-step__badge" style={{ background: cfg.color + "22", color: cfg.color }}>
            {t(`placeCategories.${cfg.key}`).toUpperCase()}
          </span>
          {MOODS.includes(step.mood) && <span className="cexp-step__mood-tag">{t(`createExperience.moods.${step.mood}`)}</span>}
        </div>
        <span className="cexp-step__name">
          {step.name || <em className="cexp-step__placeholder">…</em>}
        </span>
        {step.description && <span className="cexp-step__desc">{step.description}</span>}
        {step.personalNote && <span className="cexp-step__personal-note">{step.personalNote}</span>}
        <span className="cexp-step__edit-hint"><IoPencilOutline size={11} /> {t("common.edit")}</span>
      </button>
    </div>
  );
};

export default EditableStep;
