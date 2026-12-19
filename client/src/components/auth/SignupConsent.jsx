import { useTranslation } from "react-i18next";

const SignupConsent = ({ consent }) => {
  const { t } = useTranslation();
  const { ageConfirmed, termsAccepted, errors, setAgeConfirmed, setTermsAccepted, containerRef, ageCheckboxRef, termsCheckboxRef } = consent;

  return (
    <div className="auth__consent" ref={containerRef}>
      <label className={`auth__consent-label${errors.ageConfirmed ? " auth__consent-label--error" : ""}`}>
        <input
          ref={ageCheckboxRef}
          type="checkbox"
          checked={ageConfirmed}
          onChange={(event) => setAgeConfirmed(event.target.checked)}
        />
        <span dangerouslySetInnerHTML={{ __html: t("auth.ageConfirm") }} />
      </label>
      {errors.ageConfirmed && <p className="auth__consent-error">{errors.ageConfirmed}</p>}

      <label className={`auth__consent-label${errors.termsAccepted ? " auth__consent-label--error" : ""}`}>
        <input
          ref={termsCheckboxRef}
          type="checkbox"
          checked={termsAccepted}
          onChange={(event) => setTermsAccepted(event.target.checked)}
        />
        <span dangerouslySetInnerHTML={{
          __html: t("auth.termsAccept", {
            terms: `<a href="/terms" target="_blank" rel="noopener noreferrer">${t("auth.termsOfService")}</a>`,
            privacy: `<a href="/privacy-policy" target="_blank" rel="noopener noreferrer">${t("auth.privacyPolicy")}</a>`,
          }),
        }} />
      </label>
      {errors.termsAccepted && <p className="auth__consent-error">{errors.termsAccepted}</p>}
    </div>
  );
};

export default SignupConsent;
