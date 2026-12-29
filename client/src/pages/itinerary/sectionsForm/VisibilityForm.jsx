import { IoEarthOutline, IoLockClosedOutline } from "react-icons/io5";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";

const VisibilityForm = ({ control, publishNotice }) => {
  const { t } = useTranslation();
  const f = (key) => t(`itineraryForm.${key}`);

  return (
    <div className="form__visibility">
      <h2 className="form__subtitle">{f("visibility")}</h2>
      <Controller
        name="isPublic"
        control={control}
        render={({ field }) => (
          <div className="form__visibility-toggle">
            <button
              type="button"
              className={`form__visibility-option ${field.value ? "selected" : ""}`}
              aria-pressed={Boolean(field.value)}
              onClick={() => field.onChange(true)}
            >
              <IoEarthOutline className="form__visibility-icon" aria-hidden="true" />
              <span className="form__visibility-label">{f("visibilityPublic")}</span>
              <span className="form__visibility-desc">{f("visibilityPublicDesc")}</span>
            </button>
            <button
              type="button"
              className={`form__visibility-option ${!field.value ? "selected" : ""}`}
              aria-pressed={!field.value}
              onClick={() => field.onChange(false)}
            >
              <IoLockClosedOutline className="form__visibility-icon" aria-hidden="true" />
              <span className="form__visibility-label">{f("visibilityPrivate")}</span>
              <span className="form__visibility-desc">{f("visibilityPrivateDesc")}</span>
            </button>
          </div>
        )}
      />
      {publishNotice}
    </div>
  );
};

export default VisibilityForm;
