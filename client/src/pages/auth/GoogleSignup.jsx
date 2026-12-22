import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { USERNAME_CHANGE_COOLDOWN_DAYS, USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "@tobeatraveller/shared";
import { GoogleLogo } from "../../components/auth/GoogleSignInButton";
import SignupConsent from "../../components/auth/SignupConsent";
import { InputForm } from "../../components/form/InputForm";
import SubmitButton from "../../components/form/SubmitButton";
import Spinner from "../../components/spinner/Spinner";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSignupConsent } from "../../hooks/useSignupConsent";
import { useUsernameAvailability } from "../../hooks/useUsernameAvailability";
import { getPendingGoogleSignup, googleSignInUrl } from "../../services/auth";
import { createUserWithGoogle, setImageAuthLoaded } from "../../store/auth/authActions";
import { selectAuthError, selectimageAuthLoaded } from "../../store/auth/authSelectors";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { getRememberedCampaign } from "../../utils/campaignAttribution";
import { authImage } from "../../utils/constants/constants";
import { preloadImg } from "../../utils/preloadImg";
import { ownPagePath } from "../../utils/returnTo";
import { googleSignupSchema } from "../../utils/schemasValidation";
import LanguageSwitcher from "../../components/navbar/LanguageSwitcher";
import "./Auth.scss";

const CONFLICT_STATUS = 409;
const GOOGLE_SIGNUP_SOURCE = "google";
// What is still missing of an account started with Google: the username and the terms.
const GoogleSignup = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("auth.createAccount"), description: t("auth.googleSignupSubtitle") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = ownPagePath(searchParams.get("to"));
  const imageAuthLoaded = useSelector(selectimageAuthLoaded);
  const errorInAuth = useSelector(selectAuthError);
  const consent = useSignupConsent();
  const [pending, setPending] = useState(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(googleSignupSchema), mode: "onBlur", defaultValues: { username: "" } });

  const usernameStatus = useUsernameAvailability(useWatch({ control, name: "username" }));

  useEffect(() => {
    if (imageAuthLoaded) return;
    preloadImg(authImage, () => dispatch(setImageAuthLoaded()));
  }, [dispatch, imageAuthLoaded]);

  useEffect(() => {
    let cancelled = false;
    getPendingGoogleSignup()
      .then((found) => {
        if (cancelled) return;
        if (!found) {
          toast.error(t("auth.googleSignupExpired"));
          navigate("/login", { replace: true });
          return;
        }
        // The username is left for them to choose: one made from the email would show the email
        // to anyone who sees their profile.
        setPending(found);
      })
      .catch(() => {
        if (cancelled) return;
        toast.error(t("auth.googleFailed"));
        navigate("/login", { replace: true });
      });
    return () => { cancelled = true; };
  }, [navigate, t]);

  useEffect(() => {
    if (errorInAuth?.status === CONFLICT_STATUS && errorInAuth.field === "username") {
      setError("username", { type: "manual", message: t("auth.usernameNotAvailable") });
    }
  }, [errorInAuth, setError, t]);

  const onSubmit = (event) => {
    event.preventDefault();
    const missingConsent = consent.check();
    handleSubmit(({ username }) => {
      if (Object.keys(missingConsent).length > 0) {
        consent.showFirstMissing(missingConsent);
        return;
      }
      const signup = {
        username, termsAccepted: consent.termsAccepted, ageConfirmed: consent.ageConfirmed,
        language: i18n.resolvedLanguage, campaign: getRememberedCampaign(),
      };
      return dispatch(createUserWithGoogle(signup, () => {
        trackEvent(ANALYTICS_EVENTS.USER_SIGNED_UP, { source: GOOGLE_SIGNUP_SOURCE, referred: Boolean(pending.referralCode) });
        navigate("/welcome", { replace: true, state: returnTo === "/" ? undefined : { redirectTo: returnTo } });
      }));
    })();
  };

  if (!pending) return <Spinner />;

  return (
    <section className="auth">
      <div className="auth__lang"><LanguageSwitcher /></div>
      <div className={`auth__bg ${imageAuthLoaded ? "loaded" : ""}`} />

      <div className={`auth__visual ${imageAuthLoaded ? "auth__visual--loaded" : ""}`}>
        <Link to="/" className="auth__brand">
          <img src="/logo-white.svg" alt="ToBeATraveller" height="28" />
        </Link>
        <div className="auth__tagline">
          <h2>{t("auth.taglineRegister")}</h2>
          <p>{t("auth.taglineRegisterSub")}</p>
        </div>
      </div>

      <div className="auth__panel">
        <form onSubmit={onSubmit} className="auth__form" aria-labelledby="google-signup-title" noValidate>
          <Link to="/" className="auth__form-logo">
            <img src="/logo.svg" alt="ToBeATraveller" height="28" />
          </Link>

          <div className="auth__form-header">
            <h1 id="google-signup-title" className="auth__form-title">{t("auth.googleSignupTitle")}</h1>
            <p className="auth__form-subtitle">{t("auth.googleSignupSubtitle")}</p>
            <div className="auth__google-account">
              <GoogleLogo />
              <span className="auth__google-account-email">{t("auth.googleSignupEmail", { email: pending.email })}</span>
              <a href={googleSignInUrl({ returnTo, referralCode: pending.referralCode ?? undefined })} className="auth__google-account-switch">{t("auth.useAnotherGoogleAccount")}</a>
            </div>
          </div>

          <InputForm
            name="username"
            label={t("auth.usernameLabel")}
            type="text"
            control={control}
            error={errors.username}
            autoComplete="username"
            hint={t("auth.usernameHint", { min: USERNAME_MIN_LENGTH, max: USERNAME_MAX_LENGTH, days: USERNAME_CHANGE_COOLDOWN_DAYS })}
            right={
              usernameStatus && (
                <span className={`auth__username-status auth__username-status--${usernameStatus}`} aria-live="polite" aria-atomic="true">
                  {usernameStatus === "checking" && t("common.checking")}
                  {usernameStatus === "available" && t("auth.usernameAvailable")}
                  {usernameStatus === "taken" && t("auth.usernameTaken")}
                </span>
              )
            }
          />

          <SignupConsent consent={consent} />

          <div className="auth__form-link">
            <SubmitButton label={t("auth.createAccount")} loading={isSubmitting} disabled={usernameStatus === "taken" || usernameStatus === "checking"} />
            <Link to="/login" replace>{t("auth.alreadyHaveAccount")} <strong>{t("auth.signInLink")}</strong></Link>
          </div>
        </form>
      </div>
    </section>
  );
};

export default GoogleSignup;
