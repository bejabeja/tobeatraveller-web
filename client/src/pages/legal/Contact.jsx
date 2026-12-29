import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { selectBillingConfirmedOff, sendContact } from "@tobeatraveller/shared";
import FilterPill from "../../components/filters/FilterPill";
import { InputForm, TextAreaForm } from "../../components/form/InputForm";
import Notice from "../../components/notice/Notice";
import PageHeader from "../../components/pageHeader/PageHeader";
import { usePageMeta } from "../../hooks/usePageMeta";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { setUserInfo } from "../../store/user/userInfoActions";
import { selectMe, selectMeLoading } from "../../store/user/userInfoSelectors";
import { contactSchema, CONTACT_MESSAGE_MAX_LENGTH, CONTACT_NAME_MAX_LENGTH } from "../../utils/schemasValidation";
import "../../components/toolPage/ToolPage.scss";
import "./Contact.scss";

const CONTACT_EMAIL = "tobeatravellercompany@gmail.com";
const RATE_LIMITED_STATUS = 429;
const COUNTER_FROM = 0.8;

// What it is about, as the API calls it.
const KINDS = [
  { reason: "other", labelKey: "contact.kindQuestion" },
  { reason: "bug", labelKey: "contact.kindBug" },
  { reason: "idea", labelKey: "contact.kindIdea" },
];

const messageSchema = contactSchema.omit({ reason: true, subject: true });
const signedInMessageSchema = messageSchema.omit({ name: true, email: true });

const Questions = () => {
  const { t } = useTranslation();
  const isBetaFree = useSelector(selectBillingConfirmedOff);
  const questions = [isBetaFree && "price", "install", "privacy", "ai"].filter(Boolean);

  return (
    <section className="help__section" aria-labelledby="help-questions">
      <h2 id="help-questions" className="help__title">{t("contact.faqTitle")}</h2>
      <div className="help__questions">
        {questions.map((question, index) => (
          <details key={question} className="help__question" open={index === 0}>
            <summary>{t(`contact.faq.${question}.question`)}</summary>
            <p>{t(`contact.faq.${question}.answer`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
};

const Contact = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("contact.title"), description: t("contact.subtitle") });
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const meLoading = useSelector(selectMeLoading);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;
  // Who they are is only asked for when their account does not already say it.
  const sender = me?.email ? { name: me.username, email: me.email } : null;
  const [kind, setKind] = useState(KINDS[0]);
  const [isSent, setIsSent] = useState(false);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    if (authUser?.id && !meDetail && !meLoading) dispatch(setUserInfo(authUser.id));
  }, [authUser?.id, meDetail, meLoading, dispatch]);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(sender ? signedInMessageSchema : messageSchema),
    defaultValues: { name: "", email: "", message: "" },
  });

  const send = async (fields) => {
    setFailure(null);
    try {
      await sendContact({ ...fields, ...sender, reason: kind.reason, subject: t(kind.labelKey), language: i18n.resolvedLanguage });
      setIsSent(true);
      reset();
    } catch (error) {
      setFailure(error.status === RATE_LIMITED_STATUS ? "contact.rateLimited" : "contact.errorMsg");
    }
  };

  const emailLink = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

  return (
    <div className="help inner-page section__container">
      <PageHeader title={t("contact.title")} subtitle={t("contact.answerTime")} backTo="/" />
      <div className="tool-columns">
        <div className="tool-columns__main"><Questions /></div>

        <div className="tool-columns__side">
          <section className="help__box" aria-labelledby="help-write">
            <h2 id="help-write" className="help__title">{t("contact.writeToUs")}</h2>
            {isSent ? (
              <>
                <Notice kind="done"><strong>{t("contact.sent")}</strong> {t("contact.sentDesc")}</Notice>
                <button type="button" className="btn btn--secondary" onClick={() => setIsSent(false)}>{t("contact.sendAnother")}</button>
              </>
            ) : (
              <form className="help__form" onSubmit={handleSubmit(send)} noValidate>
                <div className="help__kinds" role="group" aria-label={t("contact.reason")}>
                  {KINDS.map((option) => (
                    <FilterPill key={option.reason} isOn={option === kind} onClick={() => setKind(option)}>{t(option.labelKey)}</FilterPill>
                  ))}
                </div>
                {!sender && (
                  <>
                    <InputForm name="name" label={t("contact.yourName")} control={control} error={errors.name}
                      autoComplete="name" maxLength={CONTACT_NAME_MAX_LENGTH} showCounter={false} />
                    <InputForm name="email" type="email" label={t("contact.yourEmail")} control={control} error={errors.email} autoComplete="email" />
                  </>
                )}
                <TextAreaForm name="message" label={t("contact.yourMessage")} control={control} error={errors.message}
                  placeholder={t("contact.messageHelp")} maxLength={CONTACT_MESSAGE_MAX_LENGTH} counterFrom={COUNTER_FROM} />
                {failure && <Notice kind="error">{t(failure)} {emailLink}</Notice>}
                <button type="submit" className="btn btn--primary help__send" disabled={isSubmitting}>
                  {isSubmitting ? t("contact.sending") : t("feedback.submit")}
                </button>
              </form>
            )}
            <p className="help__email">{t("contact.orByEmail")} {emailLink}</p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Contact;
