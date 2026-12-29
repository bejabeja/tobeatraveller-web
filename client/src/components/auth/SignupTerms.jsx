import { useTranslation } from "react-i18next";

const inNewTab = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

// What someone agrees to by creating the account, under the buttons that create it. The links
// open apart, so what is already typed is not lost.
const SignupTerms = () => {
  const { t } = useTranslation();

  return (
    <p
      className="auth__terms"
      dangerouslySetInnerHTML={{
        __html: t("auth.signupTerms", {
          terms: inNewTab("/terms", t("auth.termsShort")),
          privacy: inNewTab("/privacy-policy", t("auth.privacyShort")),
        }),
      }}
    />
  );
};

export default SignupTerms;
