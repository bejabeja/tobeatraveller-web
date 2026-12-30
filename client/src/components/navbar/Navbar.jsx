import { useState } from "react";
import { GoHome, GoSignIn } from "react-icons/go";
import {
  IoAddOutline,
  IoChatbubbleEllipsesOutline,
  IoCompassOutline,
  IoBriefcaseOutline,
  IoNotificationsOutline,
  IoPersonOutline,
  IoSearchOutline,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { useSelector } from "react-redux";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ADMIN_ROLES, selectBillingConfirmedOn, selectUnreadCount } from "@tobeatraveller/shared";
import AddSheet from "./AddSheet";
import LanguageSwitcher from "./LanguageSwitcher";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import { selectMe, selectMyItineraries } from "../../store/user/userInfoSelectors";
import { returnToState } from "../../utils/returnTo";
import { useIsTablet } from "../../hooks/useScreen";
import { SEARCH_PATH } from "../../utils/searchPath";
import { OPEN_TOOL_PATHS } from "../../utils/openToolPaths";
import { SOCIAL_ROUTES_PATH } from "../../utils/socialRoutesPath";
import { INTERNAL_PANEL_PATH } from "../../utils/internalPanelPath";
import { ROAD_TOOLS, TOOLS_PATH } from "../../utils/roadTools";
import FeedbackDialog from "../feedback/FeedbackDialog";
import "./Navbar.scss";

// One way to create a trip, by hand or with AI from its places step: no choice to make first.
const CREATE_TRIP_PATH = "/create-itinerary";
const COPIED_TRIP_PATH = /^\/itinerary\/[^/]+\/draft\/?$/;
const SETTINGS_PATH = "/settings";

// On a phone these pages start with their own greeting, way back, tabs or search, not with the logo.
const PATHS_WITH_THEIR_OWN_TOP = /^\/(|notifications|settings|internal(\/[^/]+)?|invite|subscription|contact|create-itinerary|itinerary\/[^/]+\/draft|tools|van-log|supplies|life-diary|vehicle|packing-checklist(\/[^/]+)?|explore(\/people)?|@[^/]+|(friend-)?profile\/[^/]+(\/[^/]+)?)\/?$/;

// The trips and people of Explore, and what opens from them.
const EXPLORED_PATHS = /^\/(explore|search|itinerary\/(?!edit\/)|friend-profile\/|profile\/(?!edit\/)|@)/;

const Navbar = () => {
  const { t } = useTranslation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isBetaFree = !useSelector(selectBillingConfirmedOn);
  const unreadCount = useSelector(selectUnreadCount);
  const userMe = useSelector(selectMe);
  const myItineraries = useSelector(selectMyItineraries);
  const location   = useLocation();

  const [isAdding, setIsAdding]         = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const isTablet = useIsTablet();

  const isAuthRoute = ["/login", "/register"].includes(location.pathname);
  const isHomePage = location.pathname === "/";
  const isSearchPage = location.pathname === SEARCH_PATH;

  const isOnATool = [TOOLS_PATH, ...ROAD_TOOLS.map(({ to }) => to)].some((path) => location.pathname.startsWith(path));

  // Reached from Explore, or by a link: the menu keeps saying where they are.
  const isOnMyOwn = Boolean(userMe && location.pathname.startsWith(`/profile/${userMe.id}`))
    || myItineraries?.some(({ id }) => location.pathname.startsWith(`/itinerary/${id}`));
  const isInExplore = EXPLORED_PATHS.test(location.pathname) && !isOnMyOwn;

  // Until it is known who they are, the settings, which load it.
  const myProfilePath = userMe ? `/profile/${userMe.id}` : SETTINGS_PATH;
  const isOnMyAccount = [myProfilePath, SETTINGS_PATH, INTERNAL_PANEL_PATH, "/profile/edit", "/invite", "/subscription", "/contact"].some((path) => location.pathname.startsWith(path));

  // The landing has its own two ways on, and nothing else to move between.
  const isLanding = (isHomePage || location.pathname === SOCIAL_ROUTES_PATH) && !isAuthenticated;

  // A copied route and the tools without an account ask for it themselves, when saving.
  const asksForAccountItself = isLanding || OPEN_TOOL_PATHS.includes(location.pathname) || COPIED_TRIP_PATH.test(location.pathname);

  // Signed out it stays: it is where the account is offered.
  const hidesPhoneBar = isAuthRoute || isSearchPage || (isAuthenticated && PATHS_WITH_THEIR_OWN_TOP.test(location.pathname));

  return (
    <>
      {/* Mobile: fixed top header. The search has its own box in its place. */}
      {!hidesPhoneBar && (
        <header className={`mobile-header${isAuthenticated ? "" : " mobile-header--guest"}${isLanding ? " mobile-header--landing" : ""}`}>
          <Link to="/" className="logo">
            <img src="/logo-mark.svg" alt="ToBeATraveller" className="logo__mark" width="26" height="26" />
            <img src="/logo.svg" alt="ToBeATraveller" className="logo__full" height="28" />
          </Link>
          {/* Desktop gets notifications as a sidebar nav-item; the mobile
              bottom-nav has no room for a 6th icon, so it lives here instead,
              the only other persistent chrome on small screens. */}
          {/* Its tab in the bottom bar went to the tools, used every day on the road. */}
          {isAuthenticated && (
            <Link to={SEARCH_PATH} className="mobile-header__search" aria-label={t("globalSearch.trigger")}>
              <IoSearchOutline className="mobile-header__search-icon" />
            </Link>
          )}
          {isAuthenticated && (
            <Link to="/notifications" className="mobile-header__notif" aria-label={t("nav.notifications")}>
              <IoNotificationsOutline className="mobile-header__notif-icon" />
              {unreadCount > 0 && (
                <span className="nav-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
              )}
            </Link>
          )}
          {/* Anonymous visitors have no sidebar/marketing-nav on mobile web
              (both hidden below 768px), so without this the language switch
              added to the marketing nav wasn't reachable here at all. */}
          {/* Signed out on a phone there was no way to sign up but the URL.
              Beside the language, with the logo to the left: centred, the
              logo left no room for both on a narrow phone. */}
          {!isAuthenticated && (
            <div className="mobile-header__guest-actions">
              <div className="mobile-header__lang">
                <LanguageSwitcher />
              </div>
              {asksForAccountItself
                ? <Link to="/login" state={returnToState(location)} className="mobile-header__login">{t("nav.login")}</Link>
                : <Link to="/register" className="btn btn--outline btn--sm mobile-header__register">{t(isBetaFree ? "nav.joinFree" : "nav.signUpShort")}</Link>}
            </div>
          )}
        </header>
      )}

      {/* Desktop: fixed left sidebar for the logged-in app experience */}
      {isAuthenticated ? (
        <nav className="navbar">
          <Link to="/" className="logo navbar__logo">
            <img src="/logo-mark.svg" alt="ToBeATraveller" className="logo__mark" width="26" height="26" />
            <img src="/logo.svg" alt="ToBeATraveller" className="logo__full" height="28" />
          </Link>

          {/* Single create button, straight to the form. First thing under the logo,
              like Gmail's Compose or Notion's New page, since creating a
              trip is this app's central action, not just another nav item. */}
          <Link to={CREATE_TRIP_PATH} className="nav-create" title={t("nav.createTrip")}>
            <IoAddOutline className="nav-icon" />
            <span>{t("nav.createTrip")}</span>
          </Link>

          <div className="nav-section">
            <h3>{t("nav.discover")}</h3>
            <NavLink to="/" className="nav-item" end title={t("nav.home")}>
              <GoHome className="nav-icon" />
              <span>{t("nav.home")}</span>
            </NavLink>
            <Link to="/explore" className={`nav-item${isInExplore ? " active" : ""}`} aria-current={isInExplore ? "page" : undefined} title={t("nav.explore")}>
              <IoCompassOutline className="nav-icon" />
              <span>{t("nav.explore")}</span>
            </Link>
          </div>

          <div className="nav-section">
            <h3>{t("nav.yourTools")}</h3>
            {ROAD_TOOLS.map((tool) => {
              const { to, Icon, labelKey, shortLabelKey } = tool;
              return (
                <NavLink key={to} to={to} className="nav-item" title={t(labelKey)}>
                  <Icon className="nav-icon" />
                  <span>{t(isTablet ? shortLabelKey : labelKey)}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="navbar__bottom">
            {ADMIN_ROLES.includes(userMe?.role) && (
              <NavLink to={INTERNAL_PANEL_PATH} className="nav-item" title={t("admin.dashboardTitle")}>
                <IoShieldCheckmarkOutline className="nav-icon" />
                <span>{t(isTablet ? "admin.dashboardShortTitle" : "admin.dashboardTitle")}</span>
              </NavLink>
            )}
            <button
              type="button"
              className="nav-item navbar__feedback"
              onClick={() => setFeedbackOpen(true)}
              title={t("feedback.entry")}
            >
              <IoChatbubbleEllipsesOutline className="nav-icon" />
              <span>{t("feedback.entry")}</span>
            </button>
          </div>
        </nav>
      ) : (
        /* Desktop: horizontal top nav for whoever has no account. */
        <nav className="marketing-navbar">
          <div className="marketing-navbar__inner">
            <Link to="/" className="logo marketing-navbar__logo">
              <img
                src="/logo.svg"
                alt="ToBeATraveller"
                className="logo__full"
                height="34"
              />
            </Link>

            <div className="marketing-navbar__auth">
              <LanguageSwitcher />
              <NavLink to="/explore" className="marketing-navbar__link">{t("nav.exploreRoutes")}</NavLink>
              <Link to="/login" state={returnToState(location)} className="marketing-navbar__link">{t("nav.login")}</Link>
              <Link to="/register" state={returnToState(location)} className="btn btn--outline marketing-navbar__register">{t("nav.createAccountBtn")}</Link>
            </div>
          </div>
        </nav>
      )}

      {/* Mobile: bottom tab bar */}
      {!isLanding && <nav className="bottom-nav">
        <NavLink to="/" className="bottom-nav__item" end>
          <GoHome className="bottom-nav__icon" />
          <span>{t("nav.home")}</span>
        </NavLink>
        <NavLink to="/explore" className="bottom-nav__item">
          <IoCompassOutline className="bottom-nav__icon" />
          <span>{t("nav.explore")}</span>
        </NavLink>
        {isAuthenticated && (
          <button
            type="button"
            className="bottom-nav__item bottom-nav__item--create"
            onClick={() => setIsAdding(true)}
            aria-haspopup="dialog"
            aria-label={t("nav.add")}
          >
            <span className="bottom-nav__create-mark"><IoAddOutline aria-hidden="true" /></span>
          </button>
        )}
        {/* What is done every day on the road, a tap away instead of inside the profile. */}
        {isAuthenticated && (
          <Link to={TOOLS_PATH} className={`bottom-nav__item${isOnATool ? " active" : ""}`}>
            <IoBriefcaseOutline className="bottom-nav__icon" />
            <span>{t("nav.tools")}</span>
          </Link>
        )}
        {!isAuthenticated && (
          <NavLink to={SEARCH_PATH} className="bottom-nav__item">
            <IoSearchOutline className="bottom-nav__icon" />
            <span>{t("globalSearch.trigger")}</span>
          </NavLink>
        )}
        {isAuthenticated ? (
          <Link to={myProfilePath} className={`bottom-nav__item${isOnMyAccount ? " active" : ""}`}>
            <IoPersonOutline className="bottom-nav__icon" />
            <span>{t("nav.profile")}</span>
          </Link>
        ) : (
          <NavLink to="/login" state={returnToState(location)} className="bottom-nav__item">
            <GoSignIn className="bottom-nav__icon" />
            <span>{t("nav.login")}</span>
          </NavLink>
        )}
      </nav>}

      {isAuthenticated && <FeedbackDialog isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />}

      {isAdding && <AddSheet onClose={() => setIsAdding(false)} />}
    </>
  );
};

export default Navbar;
