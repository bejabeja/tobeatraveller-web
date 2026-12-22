import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { InputForm } from "../../components/form/InputForm";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import SubmitButton from "../../components/form/SubmitButton";
import GoogleSignInButton from "../../components/auth/GoogleSignInButton";
import SignupConsent from "../../components/auth/SignupConsent";
import { useSignupConsent } from "../../hooks/useSignupConsent";
import { useUsernameAvailability } from "../../hooks/useUsernameAvailability";
import { createUser, setImageAuthLoaded } from "../../store/auth/authActions";
import {
  selectAuthError,
  selectimageAuthLoaded,
} from "../../store/auth/authSelectors";
import { selectBillingConfirmedOn, SIGNUP_SOURCE_PARAM, USERNAME_CHANGE_COOLDOWN_DAYS, USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "@tobeatraveller/shared";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { getRememberedCampaign } from "../../utils/campaignAttribution";
import { authImage } from "../../utils/constants/constants";
import { preloadImg } from "../../utils/preloadImg";
import { LOGIN_REASONS, passReturnTo } from "../../utils/returnTo";
import { signupSchema } from "../../utils/schemasValidation";
import LanguageSwitcher from "../../components/navbar/LanguageSwitcher";
import "./Auth.scss";

const CONFLICT_STATUS = 409;

const Signup = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("auth.createAccount"), description: t("auth.createAccountSubtitle") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const reason = Object.values(LOGIN_REASONS).includes(location.state?.reason) ? location.state.reason : null;
  const [searchParams] = useSearchParams();
  // From an invite link it comes filled in; typed by hand otherwise.
  const linkReferralCode = searchParams.get("ref") || "";
  const signupSource = searchParams.get(SIGNUP_SOURCE_PARAM);
  const imageAuthLoaded = useSelector(selectimageAuthLoaded);
  const errorInAuth = useSelector(selectAuthError);
  const isBetaFree = !useSelector(selectBillingConfirmedOn);
  // Most people come without one: the field waits behind a link, open when the invite link brought it.
  const [referralOpen, setReferralOpen] = useState(Boolean(linkReferralCode));

  useEffect(() => {
    if (imageAuthLoaded) return;
    preloadImg(authImage, () => {
      dispatch(setImageAuthLoaded());
    });
  }, [dispatch, imageAuthLoaded]);

  const consent = useSignupConsent();

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    mode: "onBlur",
    defaultValues: { email: "", username: "", password: "", referralCode: linkReferralCode },
  });

  const usernameStatus = useUsernameAvailability(useWatch({ control, name: "username" }));

  useEffect(() => {
    if (errorInAuth?.status !== CONFLICT_STATUS) return;
    if (errorInAuth.field === "email") {
      setError("email", { type: "manual", message: t("auth.emailInUse") });
    } else if (errorInAuth.field === "username") {
      setError("username", { type: "manual", message: t("auth.usernameNotAvailable") });
    }
  }, [errorInAuth, setError, t]);

  const onSubmit = (e) => {
    e.preventDefault();
    const missingConsent = consent.check();
    handleSubmit((data) => {
      if (Object.keys(missingConsent).length > 0) {
        consent.showFirstMissing(missingConsent);
        return;
      }
      const { termsAccepted, ageConfirmed } = consent;
      const referralCode = data.referralCode?.trim() || undefined;
      return dispatch(createUser({ ...data, referralCode, termsAccepted, ageConfirmed, language: i18n.resolvedLanguage, campaign: getRememberedCampaign() }, () => {
        trackEvent(ANALYTICS_EVENTS.USER_SIGNED_UP, { source: signupSource ?? null, referred: Boolean(referralCode) });
        navigate("/welcome", { replace: true, state: passReturnTo(location.state) });
      }));
    })();
  };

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
        <form
          onSubmit={onSubmit}
          className="auth__form"
          aria-labelledby="signup-form-title"
          noValidate
        >
          <Link to="/" className="auth__form-logo">
            <img src="/logo.svg" alt="ToBeATraveller" height="28" />
          </Link>

          <div className="auth__form-header">
            <h1 id="signup-form-title" className="auth__form-title">{t("auth.createAccount")}</h1>
            <p className="auth__form-subtitle">{t("auth.createAccountSubtitle")}</p>
            {isBetaFree && (
              <p className="auth__form-beta">
                {t("auth.betaFounderNote")}{" "}
                <Link to="/subscription">{t("auth.betaFounderLink")}</Link>
              </p>
            )}
            {reason && <p className="auth__form-reason">{t(`auth.joinReason.${reason}`)}</p>}
          </div>

          {linkReferralCode && (
            <p className="auth__form-referral-banner">{t("referral.signupBannerTitle")}</p>
          )}

          <GoogleSignInButton returnTo={location.state?.redirectTo} referralCode={linkReferralCode || undefined} />

          <InputForm name="email" label={t("auth.emailLabel")} type="email" control={control} error={errors.email} autoComplete="email" />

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
                <span
                  className={`auth__username-status auth__username-status--${usernameStatus}`}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {usernameStatus === "checking" && t("common.checking")}
                  {usernameStatus === "available" && t("auth.usernameAvailable")}
                  {usernameStatus === "taken" && t("auth.usernameTaken")}
                </span>
              )
            }
          />

          <PasswordInputForm
            name="password"
            label={t("auth.passwordLabel")}
            control={control}
            error={errors.password}
            autoComplete="new-password"
            hint={t("errors.passwordMin")}
          />

          {referralOpen ? (
            <div className="auth__referral-field">
              <InputForm
                name="referralCode"
                label={t("referral.signupCodeLabel")}
                type="text"
                control={control}
                error={errors.referralCode}
                placeholder={t("referral.signupCodePlaceholder")}
                inputProps={{ autoCapitalize: "none", spellCheck: false }}
                autoComplete="off"
                maxLength={50}
                showCounter={false}
              />
              {!linkReferralCode && <p className="auth__field-hint">{t("referral.signupCodeHint")}</p>}
            </div>
          ) : (
            <button type="button" className="auth__referral-toggle" onClick={() => setReferralOpen(true)}>
              {t("referral.signupCodeToggle")}
            </button>
          )}

          <SignupConsent consent={consent} />

          <div className="auth__form-link">
            <SubmitButton label={t("auth.createAccount")} loading={isSubmitting} disabled={usernameStatus === "taken" || usernameStatus === "checking"} />
            <Link to="/login" state={passReturnTo(location.state)} replace>{t("auth.alreadyHaveAccount")} <strong>{t("auth.signInLink")}</strong></Link>
            <Link to="/explore" className="auth__form-browse">
              {t("auth.exploreWithout")}
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
};

export default Signup;
