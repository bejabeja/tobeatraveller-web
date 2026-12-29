import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { InputForm } from "../../components/form/InputForm";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import SubmitButton from "../../components/form/SubmitButton";
import Notice from "../../components/notice/Notice";
import GoogleSignInButton from "../../components/auth/GoogleSignInButton";
import { GOOGLE_RESULT_PARAM, GOOGLE_RESULTS, GOOGLE_RETURN_PARAM } from "../../services/auth";
import { loginUser } from "../../store/auth/authActions";
import { selectAuthError } from "../../store/auth/authSelectors";
import { IS_DEV_BUILD } from "../../utils/devBuild";
import { goToReturnPage, LOGIN_REASONS, openAfterSignInState, ownPagePath, passReturnTo } from "../../utils/returnTo";
import { loginSchema } from "../../utils/schemasValidation";
import AuthPage from "./AuthPage";

const UNAUTHORIZED_STATUS = 401;
// Cancelling at Google says nothing.
const GOOGLE_RESULT_MESSAGES = { [GOOGLE_RESULTS.failed]: "auth.googleFailed", [GOOGLE_RESULTS.usePassword]: "auth.googleUsePassword" };

const GUEST_EMAIL = "test.tobeatraveller@gmail.com";
const GUEST_PASSWORD = "testtest";

const Login = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("nav.login"), description: t("auth.signInSubtitle") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const errorInAuth = useSelector(selectAuthError);
  const location = useLocation();
  const reason = Object.values(LOGIN_REASONS).includes(location.state?.reason) ? location.state.reason : null;
  const [searchParams] = useSearchParams();
  const googleResult = searchParams.get(GOOGLE_RESULT_PARAM);
  const googleReturnTo = searchParams.get(GOOGLE_RETURN_PARAM);

  // Back from Google without signing in. Said once: the marks leave the address, so going back or
  // reloading does not say it again, and where they were going stays as if they had never left.
  const handledGoogleResultRef = useRef(null);
  useEffect(() => {
    // Once, even where React runs the effect twice (development).
    if (!googleResult || handledGoogleResultRef.current === googleResult) return;
    handledGoogleResultRef.current = googleResult;
    const message = GOOGLE_RESULT_MESSAGES[googleResult];
    if (message) toast.error(t(message));
    const returnTo = googleReturnTo ? ownPagePath(googleReturnTo) : null;
    navigate("/login", { replace: true, state: returnTo ? openAfterSignInState(returnTo) : undefined });
  }, [googleResult, googleReturnTo, navigate, t]);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
    defaultValues: { email: location.state?.email ?? "", password: "" },
  });

  useEffect(() => {
    // The API answers 401 only to a wrong email or password; an outage answers otherwise.
    if (errorInAuth?.status === UNAUTHORIZED_STATUS) {
      setError("password", { type: "manual", message: t("auth.invalidCredentials") });
    }
  }, [errorInAuth, setError, t]);

  const checkUser = (data) =>
    dispatch(loginUser(data, () => goToReturnPage(navigate, location.state)));

  const loginAsGuest = () =>
    dispatch(loginUser({ email: GUEST_EMAIL, password: GUEST_PASSWORD }, () => navigate("/", { replace: true })));

  return (
    <AuthPage title={t("auth.signInTitle")} subtitle={t("auth.signInSubtitle")}>
      {reason && <Notice kind="done">{t(`auth.joinReason.${reason}`)}</Notice>}

      <GoogleSignInButton returnTo={location.state?.redirectTo} />

      <form onSubmit={handleSubmit(checkUser)} className="auth__form" noValidate>
        <InputForm name="email" label={t("auth.emailLabel")} type="email" control={control} error={errors.email} autoComplete="email" />
        <PasswordInputForm name="password" label={t("auth.passwordLabel")} control={control} error={errors.password} autoComplete="current-password" />
        <Link to="/forgot-password" state={passReturnTo(location.state)} replace className="auth__forgot">{t("auth.forgotShort")}</Link>
        <SubmitButton label={t("nav.login")} loading={isSubmitting} className="auth__submit" />
        {IS_DEV_BUILD && (
          <button type="button" className="btn btn--ghost" onClick={loginAsGuest}>{t("auth.continueAsGuest")}</button>
        )}
      </form>

      <p className="auth__other">
        {t("auth.newHere")} <Link to="/register" state={passReturnTo(location.state)} replace>{t("auth.createFree")}</Link>
      </p>
    </AuthPage>
  );
};

export default Login;
