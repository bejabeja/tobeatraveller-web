import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoInformationCircleOutline } from "react-icons/io5";
import { Link, useLocation } from "react-router-dom";
import { forgotPassword, userFacingError } from "@tobeatraveller/shared";
import { InputForm } from "../../components/form/InputForm";
import SubmitButton from "../../components/form/SubmitButton";
import Notice from "../../components/notice/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { passReturnTo } from "../../utils/returnTo";
import { forgotPasswordSchema } from "../../utils/schemasValidation";
import AuthPage from "./AuthPage";

const ForgotPassword = () => {
  const { t } = useTranslation();
  const location = useLocation();
  usePageMeta({ title: t("auth.recoverTitle"), description: t("auth.recoverSubtitle") });
  const [sentTo, setSentTo] = useState(null);
  const [isSendingAgain, setIsSendingAgain] = useState(false);
  const [serverError, setServerError] = useState(null);
  const loginState = passReturnTo(location.state);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onBlur",
    defaultValues: { email: location.state?.email ?? "" },
  });

  const send = async (email) => {
    setServerError(null);
    try {
      await forgotPassword(email);
      return true;
    } catch (error) {
      setServerError(userFacingError(t, error, t("errors.somethingWrong")));
      return false;
    }
  };

  const onSubmit = async ({ email }) => {
    if (await send(email)) setSentTo(email);
  };

  const sendAgain = async () => {
    setIsSendingAgain(true);
    if (await send(sentTo)) toast.success(t("auth.recoverSentAgain"));
    setIsSendingAgain(false);
  };

  const errorNotice = serverError && <Notice kind="error">{serverError}</Notice>;
  const backToLogin = <Link to="/login" state={loginState} replace className="auth__link">{t("auth.recoverBack")}</Link>;

  if (sentTo) {
    return (
      <AuthPage title={t("auth.recoverSentTitle")} back={{ to: "/login", state: loginState }}>
        {/* It never says whether that email has an account. */}
        <Notice kind="done"><span data-private>{t("auth.recoverSent", { email: sentTo })}</span></Notice>
        {errorNotice}
        <p className="auth__subtitle">{t("auth.recoverNotArriving")}</p>
        <button type="button" className="btn btn--secondary auth__submit" onClick={sendAgain} disabled={isSendingAgain}>
          {t("auth.recoverSendAgain")}
        </button>
        {backToLogin}
      </AuthPage>
    );
  }

  return (
    <AuthPage title={t("auth.recoverTitle")} subtitle={t("auth.recoverSubtitle")} back={{ to: "/login", state: loginState }}>
      <form onSubmit={handleSubmit(onSubmit)} className="auth__form" noValidate>
        <InputForm name="email" label={t("auth.emailLabel")} type="email" control={control} error={errors.email} autoComplete="email" />
        {errorNotice}
        <SubmitButton label={t("auth.recoverSend")} loading={isSubmitting} className="auth__submit" />
      </form>
      <Notice kind="done" Icon={IoInformationCircleOutline}>{t("auth.recoverGoogle")}</Notice>
      {backToLogin}
    </AuthPage>
  );
};

export default ForgotPassword;
