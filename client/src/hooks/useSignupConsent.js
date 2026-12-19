import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

// The two boxes every new account has to tick, however it is made: the age and the terms.
export const useSignupConsent = () => {
  const { t } = useTranslation();
  const [ageConfirmed, setAgeConfirmedValue] = useState(false);
  const [termsAccepted, setTermsAcceptedValue] = useState(false);
  const [errors, setErrors] = useState({});
  const containerRef = useRef(null);
  const ageCheckboxRef = useRef(null);
  const termsCheckboxRef = useRef(null);

  const setAgeConfirmed = (checked) => {
    setAgeConfirmedValue(checked);
    setErrors((previous) => ({ ...previous, ageConfirmed: undefined }));
  };
  const setTermsAccepted = (checked) => {
    setTermsAcceptedValue(checked);
    setErrors((previous) => ({ ...previous, termsAccepted: undefined }));
  };

  // Shows what is missing next to each box, and gives it back.
  const check = () => {
    const missing = {};
    if (!ageConfirmed) missing.ageConfirmed = t("errors.ageConfirmRequired");
    if (!termsAccepted) missing.termsAccepted = t("errors.termsRequired");
    setErrors(missing);
    return missing;
  };

  const showFirstMissing = (missing) => {
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    (missing.ageConfirmed ? ageCheckboxRef : termsCheckboxRef).current?.focus();
  };

  return {
    ageConfirmed, termsAccepted, errors, setAgeConfirmed, setTermsAccepted, check, showFirstMissing,
    containerRef, ageCheckboxRef, termsCheckboxRef,
  };
};
