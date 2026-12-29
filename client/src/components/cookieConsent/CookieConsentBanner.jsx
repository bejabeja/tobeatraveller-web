import { useEffect, useState } from "react";
import { IoCloseOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { REOPEN_COOKIE_PREFERENCES_EVENT, saveCookieConsent } from "../../utils/analytics";
import { getCookieConsent } from "../../utils/cookieConsent";
import "../form/TickBox.scss";
import "./CookieConsentBanner.scss";

const NOTHING = { analytics: false, recording: false };
const EVERYTHING = { analytics: true, recording: true };

const Option = ({ label, hint, ...props }) => (
  <label className="cookie-consent__option">
    <input type="checkbox" className="tick-box" {...props} />
    <span>
      <strong>{label}</strong>
      <span className="cookie-consent__option-hint">{hint}</span>
    </span>
  </label>
);

const CookieConsentBanner = () => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(() => getCookieConsent() === null);
  const [isChoosing, setIsChoosing] = useState(false);
  // Nothing is ticked beforehand: agreeing has to be something they do.
  const [choice, setChoice] = useState(NOTHING);

  // Whoever comes back to it from the settings wants to see, and change, what they said.
  useEffect(() => {
    const reopen = () => {
      setChoice(getCookieConsent() ?? NOTHING);
      setIsChoosing(true);
      setIsVisible(true);
    };
    window.addEventListener(REOPEN_COOKIE_PREFERENCES_EVENT, reopen);
    return () => window.removeEventListener(REOPEN_COOKIE_PREFERENCES_EVENT, reopen);
  }, []);

  if (!isVisible) return null;

  const close = () => {
    setIsVisible(false);
    setIsChoosing(false);
  };

  const answer = (consent) => {
    saveCookieConsent(consent);
    close();
  };

  return (
    <div className="cookie-consent" role="dialog" aria-live="polite" aria-label={t("cookieConsent.title")}>
      <div className="cookie-consent__header">
        <p className="cookie-consent__title">{t(isChoosing ? "cookieConsent.title" : "cookieConsent.ask")}</p>
        {/* Only for whoever has answered: closing it leaves that answer as it was. */}
        {getCookieConsent() && (
          <button type="button" className="cookie-consent__close" onClick={close} aria-label={t("common.close")}>
            <IoCloseOutline aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="cookie-consent__text">
        {t("cookieConsent.notice")} <Link to="/privacy-policy">{t("cookieConsent.learnMore")}</Link>
      </p>

      {isChoosing && (
        <div className="cookie-consent__options">
          <Option label={t("cookieConsent.necessary")} hint={t("cookieConsent.necessaryHint")} checked disabled readOnly />
          <Option
            label={t("cookieConsent.analytics")}
            hint={t("cookieConsent.analyticsHint")}
            checked={choice.analytics}
            onChange={(event) => setChoice(event.target.checked ? { analytics: true, recording: false } : NOTHING)}
          />
          <Option
            label={t("cookieConsent.recording")}
            hint={t("cookieConsent.recordingHint")}
            checked={choice.recording}
            // It cannot be done without the analytics: choosing it chooses both.
            onChange={(event) => setChoice(event.target.checked ? EVERYTHING : { ...choice, recording: false })}
          />
        </div>
      )}

      {isChoosing && (
        <button type="button" className="btn btn--secondary" onClick={() => answer(choice)}>{t("cookieConsent.saveChoice")}</button>
      )}
      {/* Saying no takes as little as saying yes: the same button for both. */}
      <div className="cookie-consent__actions">
        <button type="button" className="btn btn--secondary" onClick={() => answer(NOTHING)}>{t("cookieConsent.no")}</button>
        <button type="button" className="btn btn--secondary" onClick={() => answer(EVERYTHING)}>{t("cookieConsent.yes")}</button>
      </div>
      {!isChoosing && <button type="button" className="btn btn--link" onClick={() => setIsChoosing(true)}>{t("cookieConsent.choose")}</button>}
    </div>
  );
};

export default CookieConsentBanner;
