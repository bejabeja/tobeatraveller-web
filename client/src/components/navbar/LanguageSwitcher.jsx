import { useEffect, useState } from "react";
import { IoChevronDownOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { APP_LANGUAGES, toAppLanguage } from "@tobeatraveller/shared";
import "./LanguageSwitcher.scss";

// Self-contained so it can be mounted several times at once without cross-talk: in the
// marketing top nav, in the mobile header (<480px, see .mobile-header__lang), and on the
// account and welcome pages, which have no menu.
const LanguageSwitcher = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const currentLanguage = APP_LANGUAGES.find((lang) => lang.code === toAppLanguage(i18n.language));

  useEffect(() => setIsOpen(false), [location]);

  return (
    <div className="lang-switcher">
      <button
        type="button"
        className="lang-switcher__trigger"
        onClick={() => setIsOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t("settings.language")}
      >
        <span aria-hidden="true">{currentLanguage.flag}</span>
        <IoChevronDownOutline className="lang-switcher__chevron" aria-hidden="true" />
      </button>

      {isOpen && (
        <>
          <div className="lang-switcher__backdrop" onClick={() => setIsOpen(false)} />
          <ul className="lang-switcher__menu" role="listbox">
            {APP_LANGUAGES.map((lang) => (
              <li key={lang.code}>
                <button
                  type="button"
                  className={`lang-switcher__option${lang.code === currentLanguage.code ? " lang-switcher__option--active" : ""}`}
                  role="option"
                  aria-selected={lang.code === currentLanguage.code}
                  onClick={() => { i18n.changeLanguage(lang.code); setIsOpen(false); }}
                >
                  <span aria-hidden="true">{lang.flag}</span>
                  <span>{lang.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default LanguageSwitcher;
