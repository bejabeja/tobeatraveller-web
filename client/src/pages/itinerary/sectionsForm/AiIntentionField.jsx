import { useTranslation } from "react-i18next";
import { AI_INTENTION_MAX_LENGTH } from "@tobeatraveller/shared";

const AiIntentionField = ({ intention, setIntention, destinationName, disabled = false }) => {
  const { t } = useTranslation();

  return (
    <div className="input">
      <label htmlFor="ai-intention" className="input__label">{t("createExperience.lookingFor")}</label>
      <textarea
        id="ai-intention"
        className="input__field"
        value={intention}
        onChange={(event) => setIntention(event.target.value)}
        placeholder={t("createExperience.intentionPlaceholder", { destination: destinationName || "…" })}
        maxLength={AI_INTENTION_MAX_LENGTH}
        disabled={disabled}
      />
      <span className="input__hint">{t("createExperience.intentionHint")}</span>
    </div>
  );
};

export default AiIntentionField;
