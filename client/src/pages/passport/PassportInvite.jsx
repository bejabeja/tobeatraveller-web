import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { signupUrlFromPassport } from "@tobeatraveller/shared";
import CountryPickerDialog from "../../components/passport/CountryPickerDialog";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, PASSPORT_VIEWERS } from "../../utils/analyticsEvents";
import { getPendingDeclaredCountries, setPendingDeclaredCountries } from "../../utils/pendingDeclaredCountries";

// Where a shared passport turns visitors into users: someone without an
// account is invited to create their own (keeping the referral code the
// link came with); a member is pointed to their own passport.
const PassportInvite = ({ authUserId, referralCode, t }) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [markedCodes, setMarkedCodes] = useState(getPendingDeclaredCountries);
  const closePicker = useCallback(() => setIsPickerOpen(false), []);
  const trackClick = () => trackEvent(ANALYTICS_EVENTS.PASSPORT_INVITE_CLICKED, {
    viewer: authUserId ? PASSPORT_VIEWERS.MEMBER : PASSPORT_VIEWERS.ANONYMOUS,
    from_shared_link: Boolean(referralCode),
  });

  // Kept in this browser as they go, and saved to the account once they
  // sign up (see useSyncPendingDeclaredCountries).
  const rememberMarks = (codes) => {
    setMarkedCodes(codes);
    setPendingDeclaredCountries(codes);
  };

  const goToSignup = () => {
    trackEvent(ANALYTICS_EVENTS.PASSPORT_COUNTRIES_DECLARED, { stage: PASSPORT_VIEWERS.ANONYMOUS, count: markedCodes.length });
    trackClick();
  };

  return (
    <aside className="passport__panel">
      <h2 className="passport__panel-title">{t("passport.visitorCtaTitle")}</h2>
      {authUserId ? (
        <Link to={`/profile/${authUserId}/passport`} className="btn btn--primary" onClick={trackClick}>
          {t("passport.memberCtaButton")}
        </Link>
      ) : (
        <>
          <p className="passport__panel-text">{t("passport.visitorCtaText")}</p>
          <div className="passport__panel-actions">
            <button type="button" className="btn btn--primary" onClick={() => setIsPickerOpen(true)}>
              {t("passport.visitorTryButton")}
            </button>
            <Link to={signupUrlFromPassport(referralCode)} className="btn btn--secondary" onClick={trackClick}>
              {t("passport.visitorCtaButton")}
            </Link>
          </div>
          <CountryPickerDialog
            isOpen={isPickerOpen}
            onClose={closePicker}
            initialSelected={markedCodes}
            onChange={rememberMarks}
            note={t("passport.visitorTryHint")}
            renderActions={(selected) => (
              <Link
                to={signupUrlFromPassport(referralCode)}
                className={`btn btn--primary${selected.length === 0 ? " btn--disabled" : ""}`}
                aria-disabled={selected.length === 0}
                onClick={(event) => { if (selected.length === 0) event.preventDefault(); else goToSignup(); }}
              >
                {t("passport.visitorTrySave")}
              </Link>
            )}
          />
        </>
      )}
    </aside>
  );
};

export default PassportInvite;
