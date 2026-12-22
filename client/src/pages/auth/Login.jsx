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
import GoogleSignInButton from "../../components/auth/GoogleSignInButton";
import { GOOGLE_RESULT_PARAM, GOOGLE_RESULTS, GOOGLE_RETURN_PARAM } from "../../services/auth";
import { loginUser, setImageAuthLoaded } from "../../store/auth/authActions";
import {
  selectAuthError,
  selectimageAuthLoaded,
} from "../../store/auth/authSelectors";
import { authImage } from "../../utils/constants/constants";
import { IS_DEV_BUILD } from "../../utils/devBuild";
import { preloadImg } from "../../utils/preloadImg";
import { goToReturnPage, LOGIN_REASONS, openAfterSignInState, ownPagePath, passReturnTo } from "../../utils/returnTo";
import { loginSchema } from "../../utils/schemasValidation";
import LanguageSwitcher from "../../components/navbar/LanguageSwitcher";
import "./Auth.scss";

const UNAUTHORIZED_STATUS = 401;
// Cancelling at Google says nothing.
const GOOGLE_RESULT_MESSAGES = { [GOOGLE_RESULTS.failed]: "auth.googleFailed", [GOOGLE_RESULTS.usePassword]: "auth.googleUsePassword" };

const GUEST_EMAIL = "test.tobeatraveller@gmail.com";
const GUEST_PASSWORD = "testtest";

const Login = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("auth.signIn"), description: t("auth.signInSubtitle") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const imageAuthLoaded = useSelector(selectimageAuthLoaded);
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

  useEffect(() => {
    if (imageAuthLoaded) return;
    preloadImg(authImage, () => {
      dispatch(setImageAuthLoaded());
    });
  }, [dispatch, imageAuthLoaded]);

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
    <section className="auth">
      <div className="auth__lang"><LanguageSwitcher /></div>
      <div className={`auth__bg ${imageAuthLoaded ? "loaded" : ""}`} />

      <div className={`auth__visual ${imageAuthLoaded ? "auth__visual--loaded" : ""}`}>
        <Link to="/" className="auth__brand">
          <img src="/logo-white.svg" alt="ToBeATraveller" height="28" />
        </Link>
        <div className="auth__tagline">
          <h2>{t("auth.taglineLogin")}</h2>
          <p>{t("auth.taglineLoginSub")}</p>
        </div>
      </div>

      <div className="auth__panel">
        <form onSubmit={handleSubmit(checkUser)} className="auth__form" noValidate>
          <Link to="/" className="auth__form-logo">
            <img src="/logo.svg" alt="ToBeATraveller" height="28" />
          </Link>

          <div className="auth__form-header">
            <h1 className="auth__form-title">{t("auth.welcomeBack")}</h1>
            <p className="auth__form-subtitle">{t("auth.signInSubtitle")}</p>
            {reason && <p className="auth__form-reason">{t(`auth.joinReason.${reason}`)}</p>}
          </div>

          <GoogleSignInButton returnTo={location.state?.redirectTo} />

          <InputForm name="email" label={t("auth.emailLabel")} type="email" control={control} error={errors.email} autoComplete="email" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <PasswordInputForm name="password" label={t("auth.passwordLabel")} control={control} error={errors.password} autoComplete="current-password" />
            <Link
              to="/forgot-password"
              state={passReturnTo(location.state)}
              replace
              style={{
                alignSelf: "flex-end",
                fontSize: "0.875rem",
                color: "var(--text-secondary-color)",
                textDecoration: "none",
                marginTop: "0.2rem",
              }}
            >
              {t("auth.forgotPassword")}
            </Link>
          </div>

          <div className="auth__form-link">
            <SubmitButton label={t("auth.signIn")} loading={isSubmitting} />
            {IS_DEV_BUILD && (
              <button type="button" className="auth__form-guest" onClick={loginAsGuest}>
                {t("auth.continueAsGuest")}
              </button>
            )}
            <Link to="/register" state={passReturnTo(location.state)} replace>{t("auth.noAccount")} <strong>{t("auth.createAccountLink")}</strong></Link>
            <Link to="/explore" className="auth__form-browse">
              {t("auth.exploreWithout")}
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
};

export default Login;
