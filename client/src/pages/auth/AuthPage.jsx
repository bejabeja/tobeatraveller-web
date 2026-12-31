import { IoChevronBackOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useIsPhone } from "../../hooks/useScreen";
import GuestMenu from "../../components/navbar/GuestMenu";
import LanguageSwitcher from "../../components/navbar/LanguageSwitcher";
import "./Auth.scss";

// The frame of every page about getting into an account. `back` is the page before it
// (`{ to, state }`), for the ones that are one step further in. `isSubtitlePrivate`: it has their
// email in it, which screen recordings must not show.
const AuthPage = ({ title, subtitle, isSubtitlePrivate = false, back, children }) => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();

  return (
    <section className="auth">
      <div className="auth__photo" aria-hidden="true" />
      <div className="auth__side">
        <div className="auth__bar">
          {back && (
            <Link to={back.to} state={back.state} replace className="auth__back" aria-label={t("common.back")}>
              <IoChevronBackOutline aria-hidden="true" />
            </Link>
          )}
          <div className="auth__menu">{isPhone ? <GuestMenu offersAccount={false} /> : <LanguageSwitcher />}</div>
        </div>
        <div className="auth__content">
          <Link to="/" className="auth__logo">
            <img src="/logo-mark.svg" alt="ToBeATraveller" width="52" height="52" />
          </Link>
          <div>
            <h1 className="auth__title">{title}</h1>
            {subtitle && <p className="auth__subtitle" data-private={isSubtitlePrivate || undefined}>{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </section>
  );
};

export default AuthPage;
