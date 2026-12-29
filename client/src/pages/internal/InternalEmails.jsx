import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import { APP_LANGUAGES, SUPERADMIN_ROLE, toAppLanguage } from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SelectMenu from "../../components/form/SelectMenu";
import { getEmailPreviews } from "../../services/emailPreviews";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { selectMe } from "../../store/user/userInfoSelectors";
import "./InternalEmails.scss";

const LANGUAGE_OPTIONS = APP_LANGUAGES.map(({ code, name }) => ({ value: code, label: name }));

// Its links open nowhere: the frame is not allowed to open pages, and they carry no real token.
const withDeadLinks = (html) => html.replace("<head>", '<head><base target="_blank">');

const fitToContent = ({ currentTarget: frame }) => {
  frame.style.height = `${frame.contentDocument.documentElement.scrollHeight}px`;
};

const InternalEmails = () => {
  const { t, i18n } = useTranslation();
  const me = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const isSuperadmin = (me ?? authUser)?.role === SUPERADMIN_ROLE;
  const [language, setLanguage] = useState(() => toAppLanguage(i18n.language));
  const [emails, setEmails] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (!isSuperadmin) return undefined;
    let isCurrent = true;
    getEmailPreviews(language)
      .then((data) => { if (isCurrent) { setEmails(data.emails); setError(null); } })
      .catch(() => { if (isCurrent) setError("error"); });
    return () => { isCurrent = false; };
  }, [isSuperadmin, language]);

  useEffect(load, [load]);

  if (!isSuperadmin) return <Navigate to="/internal/users" replace />;
  if (error) return <FeatureLoadState status={error} onRetry={load} />;

  const email = emails.find(({ id }) => id === selectedId) ?? emails[0];
  if (!email) {
    return <div className="internal-panel" role="status" aria-busy="true" aria-label={t("common.loading")} />;
  }

  return (
    <div className="internal-panel">
      <p className="internal-panel__intro">{t("admin.emailsIntro")}</p>
      <div className="internal-emails__choices">
        <SelectMenu
          ariaLabel={t("admin.emailsChoose")}
          options={emails.map(({ id }) => ({ value: id, label: t(`admin.emailNames.${id}`) }))}
          value={email.id}
          onChange={setSelectedId}
        />
        <SelectMenu ariaLabel={t("settings.language")} options={LANGUAGE_OPTIONS} value={language} onChange={setLanguage} />
      </div>
      <p className="internal-emails__subject">
        <span className="internal-panel__meta">{t("admin.emailsSubject")}</span> {email.subject}
      </p>
      <iframe
        key={`${email.id}-${email.subject}`}
        className="internal-emails__preview"
        title={t(`admin.emailNames.${email.id}`)}
        sandbox="allow-same-origin"
        srcDoc={withDeadLinks(email.html)}
        onLoad={fitToContent}
      />
    </div>
  );
};

export default InternalEmails;
