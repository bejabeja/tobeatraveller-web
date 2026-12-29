import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { PASSWORD_MIN_LENGTH, selectBillingConfirmedOn, SIGNUP_SOURCE_PARAM } from "@tobeatraveller/shared";
import GoogleSignInButton from "../../components/auth/GoogleSignInButton";
import SignupTerms from "../../components/auth/SignupTerms";
import { InputForm } from "../../components/form/InputForm";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import SubmitButton from "../../components/form/SubmitButton";
import Notice from "../../components/notice/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { createUser } from "../../store/auth/authActions";
import { selectAuthError } from "../../store/auth/authSelectors";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { getRememberedCampaign } from "../../utils/campaignAttribution";
import { goToReturnPage, LOGIN_REASONS, passReturnTo } from "../../utils/returnTo";
import { signupSchema } from "../../utils/schemasValidation";
import AuthPage from "./AuthPage";

const CONFLICT_STATUS = 409;
const EMAIL_TAKEN = "taken";

const Signup = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("auth.createTitle"), description: t("landing.text") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const reason = Object.values(LOGIN_REASONS).includes(location.state?.reason) ? location.state.reason : null;
  const [searchParams] = useSearchParams();
  // From an invite link it comes filled in; typed by hand otherwise.
  const linkReferralCode = searchParams.get("ref") || "";
  const signupSource = searchParams.get(SIGNUP_SOURCE_PARAM);
  const errorInAuth = useSelector(selectAuthError);
  const isBetaFree = !useSelector(selectBillingConfirmedOn);
  // Most people come without one: the field waits behind a link, open when the invite link brought it.
  const [referralOpen, setReferralOpen] = useState(Boolean(linkReferralCode));

  const {
    control,
    getValues,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    mode: "onBlur",
    defaultValues: { email: "", password: "", referralCode: linkReferralCode },
  });

  useEffect(() => {
    if (errorInAuth?.status === CONFLICT_STATUS && errorInAuth.field === "email") {
      setError("email", { type: EMAIL_TAKEN, message: t("auth.emailTaken") });
    }
  }, [errorInAuth, setError, t]);

  // By creating it they accept the terms and confirm their age, as SignupTerms says.
  const onSubmit = (data) => {
    const referralCode = data.referralCode?.trim() || undefined;
    const account = {
      ...data, referralCode, termsAccepted: true, ageConfirmed: true, language: i18n.resolvedLanguage, campaign: getRememberedCampaign(),
    };
    return dispatch(createUser(account, () => {
      trackEvent(ANALYTICS_EVENTS.USER_SIGNED_UP, { source: signupSource ?? null, referred: Boolean(referralCode) });
      goToReturnPage(navigate, location.state);
    }));
  };

  // Whoever already has an account goes on with the email they typed.
  const withTypedEmail = () => ({ ...passReturnTo(location.state), email: getValues("email") });

  return (
    <AuthPage title={t("auth.createTitle")} subtitle={isBetaFree ? t("auth.freeInBeta") : undefined}>
      {reason && <Notice kind="done">{t(`auth.joinReason.${reason}`)}</Notice>}
      {linkReferralCode && <Notice kind="done">{t("referral.signupBannerTitle")}</Notice>}

      <GoogleSignInButton returnTo={location.state?.redirectTo} referralCode={linkReferralCode || undefined} showsTerms />

      <form onSubmit={handleSubmit(onSubmit)} className="auth__form" noValidate>
        <InputForm
          name="email"
          label={t("auth.emailLabel")}
          type="email"
          control={control}
          error={errors.email}
          errorAction={errors.email?.type === EMAIL_TAKEN && (
            <>
              <Link to="/login" state={withTypedEmail()} replace>{t("nav.login")}</Link>
              {" · "}
              <Link to="/forgot-password" state={withTypedEmail()} replace>{t("auth.emailTakenForgot")}</Link>
            </>
          )}
          autoComplete="email"
        />
        <PasswordInputForm
          name="password"
          label={t("auth.passwordLabel")}
          control={control}
          error={errors.password}
          autoComplete="new-password"
          hint={t("errors.atLeastChars", { min: PASSWORD_MIN_LENGTH })}
        />
        {referralOpen && (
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
            hint={linkReferralCode ? undefined : t("referral.signupCodeHint")}
          />
        )}
        <SubmitButton label={t("auth.createAccount")} loading={isSubmitting} className="auth__submit" />
      </form>

      <SignupTerms />

      <p className="auth__other">
        {t("auth.alreadyHaveAccount")} <Link to="/login" state={passReturnTo(location.state)} replace>{t("nav.login")}</Link>
        {!referralOpen && (
          <>
            {" · "}
            <button type="button" onClick={() => setReferralOpen(true)}>{t("referral.signupCodeToggle")}</button>
          </>
        )}
      </p>
    </AuthPage>
  );
};

export default Signup;
