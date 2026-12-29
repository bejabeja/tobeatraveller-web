import { useId } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import Stepper from "../../../components/form/Stepper";

const MAX_TRAVELLERS = 20;

const TravellersForm = ({ control, titleClassName = "form__subtitle" }) => {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <div className="form__travellers" role="group" aria-labelledby={titleId}>
      <h2 id={titleId} className={titleClassName}>{t("itineraryForm.travellers")}</h2>
      <Controller
        name="numberOfTravellers"
        control={control}
        // Kept as text, as the form holds it everywhere else: a number failed the form's check on saving.
        render={({ field }) => (
          <Stepper
            value={parseInt(field.value) || 1}
            onChange={(value) => field.onChange(String(value))}
            max={MAX_TRAVELLERS}
            fewerLabel={t("common.decrease")}
            moreLabel={t("common.increase")}
          />
        )}
      />
    </div>
  );
};

export default TravellersForm;
