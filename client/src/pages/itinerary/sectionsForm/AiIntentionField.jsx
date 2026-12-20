import { useTranslation } from "react-i18next";
import { AI_INTENTION_MAX_LENGTH } from "@tobeatraveller/shared";

const AiIntentionField = ({ intention, setIntention, destinationName, disabled = false }) => {
  const { t } = useTranslation();

  return (
    <div className="form__ai-intention">
      <label htmlFor="ai-intention" className="form__ai-intention-label">{t("createExperience.lookingFor")}</label>
      <textarea
        id="ai-intention"
        className="form__ai-intention-input"
        value={intention}
        onChange={(event) => setIntention(event.target.value)}
        placeholder={t("createExperience.intentionPlaceholder", { destination: destinationName || "…" })}
        rows={2}
        maxLength={AI_INTENTION_MAX_LENGTH}
        disabled={disabled}
      />
      <span className="form__ai-intention-hint">{t("createExperience.intentionHint")}</span>
    </div>
  );
};

export default AiIntentionField;
