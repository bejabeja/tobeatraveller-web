import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { checkPasswordResetLink, PASSWORD_MIN_LENGTH, userFacingError } from "@tobeatraveller/shared";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import SubmitButton from "../../components/form/SubmitButton";
import Notice from "../../components/notice/Notice";
import Spinner from "../../components/spinner/Spinner";
import { usePageMeta } from "../../hooks/usePageMeta";
import { setNewPassword } from "../../store/auth/authActions";
import { resetPasswordSchema } from "../../utils/schemasValidation";
import AuthPage from "./AuthPage";

// What the API answers to a link that is spent, out of date or cut short.
const DEAD_LINK_STATUSES = [400, 404];
const isDeadLink = (error) => DEAD_LINK_STATUSES.includes(error.status);

const ResetPassword = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("auth.newPasswordTitle"), description: t("auth.newPasswordThenIn") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [link, setLink] = useState({ status: token ? "checking" : "dead", email: null });
  const [serverError, setServerError] = useState(null);

  // Said on opening it, not after they have thought of a new password.
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    checkPasswordResetLink(token)
      .then(({ email }) => { if (!cancelled) setLink({ status: "good", email }); })
      // Not being able to ask is not a bad link: they can still try.
      .catch((error) => { if (!cancelled) setLink({ status: isDeadLink(error) ? "dead" : "good", email: null }); });
    return () => { cancelled = true; };
  }, [token]);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetPasswordSchema), mode: "onBlur", defaultValues: { newPassword: "" } });

  const onSubmit = async ({ newPassword }) => {
    setServerError(null);
    try {
      await dispatch(setNewPassword(token, newPassword));
      navigate("/", { replace: true });
    } catch (error) {
      if (isDeadLink(error)) setLink({ status: "dead", email: null });
      else setServerError(userFacingError(t, error, t("errors.somethingWrong")));
    }
  };

  if (link.status === "checking") return <Spinner />;

  if (link.status === "dead") {
    return (
      <AuthPage title={t("auth.linkExpiredTitle")} subtitle={t("auth.linkExpiredText")} back={{ to: "/login" }}>
        <Link to="/forgot-password" replace className="btn btn--primary auth__submit">{t("auth.linkExpiredAsk")}</Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      title={t("auth.newPasswordTitle")}
      subtitle={link.email ? t("auth.newPasswordFor", { email: link.email }) : t("auth.newPasswordThenIn")}
      isSubtitlePrivate={Boolean(link.email)}
      back={{ to: "/login" }}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="auth__form" noValidate>
        <PasswordInputForm
          name="newPassword"
          label={t("auth.newPasswordLabel")}
          control={control}
          error={errors.newPassword}
          autoComplete="new-password"
          hint={t("errors.atLeastChars", { min: PASSWORD_MIN_LENGTH })}
        />
        {serverError && <Notice kind="error">{serverError}</Notice>}
        <SubmitButton label={t("auth.newPasswordSave")} loading={isSubmitting} className="auth__submit" />
      </form>
      <p className="auth__terms">{t("auth.newPasswordExpiry")}</p>
    </AuthPage>
  );
};

export default ResetPassword;
