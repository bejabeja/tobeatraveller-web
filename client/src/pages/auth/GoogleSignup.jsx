import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { GoogleLogo } from "../../components/auth/GoogleSignInButton";
import SignupTerms from "../../components/auth/SignupTerms";
import Spinner from "../../components/spinner/Spinner";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getPendingGoogleSignup, googleSignInUrl } from "../../services/auth";
import { createUserWithGoogle } from "../../store/auth/authActions";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { getRememberedCampaign } from "../../utils/campaignAttribution";
import { rememberTermsSeen, takeTermsSeen } from "../../utils/googleSignupTerms";
import { ownPagePath } from "../../utils/returnTo";
import AuthPage from "./AuthPage";

const GOOGLE_SIGNUP_SOURCE = "google";

// Back from Google without an account yet. From the sign-up page, where the terms are, it is made
// straight away; from the sign-in page they are told the terms first.
const GoogleSignup = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("auth.createTitle"), description: t("auth.googleSignupSubtitle") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = ownPagePath(searchParams.get("to"));
  const [pending, setPending] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const language = i18n.resolvedLanguage;

  const createAccount = useCallback(async ({ referralCode }) => {
    setIsCreating(true);
    await dispatch(createUserWithGoogle(
      { termsAccepted: true, ageConfirmed: true, language, campaign: getRememberedCampaign() },
      () => {
        trackEvent(ANALYTICS_EVENTS.USER_SIGNED_UP, { source: GOOGLE_SIGNUP_SOURCE, referred: Boolean(referralCode) });
        navigate(returnTo, { replace: true });
      },
    ));
    setIsCreating(false);
  }, [dispatch, language, navigate, returnTo]);

  useEffect(() => {
    let cancelled = false;
    const backToLogin = (messageKey) => {
      toast.error(t(messageKey));
      navigate("/login", { replace: true });
    };
    getPendingGoogleSignup()
      .then(async (found) => {
        if (cancelled) return;
        if (!found) {
          backToLogin("auth.googleSignupExpired");
          return;
        }
        if (takeTermsSeen()) await createAccount(found);
        setPending(found);
      })
      .catch(() => { if (!cancelled) backToLogin("auth.googleFailed"); });
    return () => { cancelled = true; };
  }, [createAccount, navigate, t]);

  if (!pending) return <Spinner />;

  return (
    <AuthPage title={t("auth.googleSignupTitle")} subtitle={t("auth.googleSignupSubtitle")}>
      <div className="auth__google-account">
        <GoogleLogo />
        <span className="auth__google-account-email" data-private>{t("auth.googleSignupEmail", { email: pending.email })}</span>
        <a
          href={googleSignInUrl({ returnTo, referralCode: pending.referralCode ?? undefined })}
          onClick={() => rememberTermsSeen(true)}
          className="auth__google-account-switch"
        >
          {t("auth.useAnotherGoogleAccount")}
        </a>
      </div>
      <button type="button" className="btn btn--primary auth__submit" onClick={() => createAccount(pending)} disabled={isCreating} aria-busy={isCreating}>
        {isCreating ? t("common.loading") : t("auth.createAccount")}
      </button>
      <SignupTerms />
      <p className="auth__other">
        {t("auth.alreadyHaveAccount")} <Link to="/login" replace>{t("nav.login")}</Link>
      </p>
    </AuthPage>
  );
};

export default GoogleSignup;
