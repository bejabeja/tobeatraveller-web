import { useEffect, useState } from "react";
import { IoChevronForward, IoMenuOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { APP_LANGUAGES, toAppLanguage } from "@tobeatraveller/shared";
import { EXPLORE_PATH } from "../../utils/exploreUrlState";
import { OPEN_CALCULATOR_PATH, OPEN_CHECKLIST_PATH } from "../../utils/openToolPaths";
import { returnToState } from "../../utils/returnTo";
import FilterPill from "../filters/FilterPill";
import Sheet from "../sheet/Sheet";
import "./GuestMenu.scss";

const PAGES = [
  { to: EXPLORE_PATH, labelKey: "nav.exploreRoutes" },
  { to: "/subscription", labelKey: "footer.plans" },
  { to: OPEN_CHECKLIST_PATH, labelKey: "openTools.checklist.title" },
  { to: OPEN_CALCULATOR_PATH, labelKey: "openTools.calculator.title" },
  { to: "/contact", labelKey: "footer.contact" },
];

// The way to every page, on a phone, for whoever has no account.
// `offersAccount`: not on the account pages, which are that themselves.
const GuestMenu = ({ offersAccount = true, className = "guest-menu__button" }) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  // Going back with it open changes the page under it, and the bar it is in stays.
  useEffect(() => setIsOpen(false), [location]);

  const accountLinks = offersAccount && (
    <>
      <Link to="/login" state={returnToState(location)} className="btn btn--secondary" onClick={close}>{t("nav.login")}</Link>
      <Link to="/register" state={returnToState(location)} className="btn btn--primary" onClick={close}>{t("nav.createAccountBtn")}</Link>
    </>
  );

  return (
    <>
      <button type="button" className={className} onClick={() => setIsOpen(true)} aria-haspopup="dialog" aria-label={t("nav.menu")}>
        <IoMenuOutline aria-hidden="true" />
      </button>

      {isOpen && (
        <Sheet title={t("nav.menu")} onClose={close} footer={accountLinks}>
          <nav aria-label={t("nav.menu")}>
            <ul className="guest-menu__pages">
              {PAGES.map(({ to, labelKey }) => (
                <li key={to}>
                  <Link to={to} className="guest-menu__page" aria-current={location.pathname === to ? "page" : undefined} onClick={close}>
                    {t(labelKey)}
                    <IoChevronForward aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div role="group" aria-label={t("settings.language")}>
            <p className="guest-menu__label" aria-hidden="true">{t("settings.language")}</p>
            <div className="guest-menu__languages">
              {APP_LANGUAGES.map(({ code, name }) => (
                <FilterPill key={code} isOn={code === toAppLanguage(i18n.language)} onClick={() => i18n.changeLanguage(code)}>{name}</FilterPill>
              ))}
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
};

export default GuestMenu;
