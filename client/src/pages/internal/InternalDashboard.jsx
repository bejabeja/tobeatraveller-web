import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { SUPERADMIN_ROLE } from "@tobeatraveller/shared";
import PageHeader from "../../components/pageHeader/PageHeader";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { selectMe } from "../../store/user/userInfoSelectors";
import { INTERNAL_PANEL_PATH } from "../../utils/internalPanelPath";
import "../../components/pageTabs/PageTabs.scss";
import "./InternalPanel.scss";
import "./InternalDashboard.scss";

const SETTINGS_PATH = "/settings";
const TABS = [
  { path: "users", labelKey: "admin.usersTitle" },
  { path: "audit-log", labelKey: "admin.auditLogTitle" },
  { path: "referrals", labelKey: "admin.referralsTitle" },
  { path: "reports", labelKey: "admin.reportsTitle" },
  { path: "feedback", labelKey: "admin.feedbackTitle" },
  { path: "visits", labelKey: "admin.visitsTitle" },
  { path: "signups", labelKey: "admin.signupsTitle" },
  { path: "limits", labelKey: "admin.limitPressureTitle" },
  { path: "emails", labelKey: "admin.emailsTitle", superadminOnly: true },
];

const tabClassName = ({ isActive }) => `page-tabs__tab${isActive ? " page-tabs__tab--active" : ""}`;

const InternalDashboard = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("admin.dashboardTitle") });
  const { pathname } = useLocation();
  const tabsRef = useRef(null);
  const me = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const isSuperadmin = (me ?? authUser)?.role === SUPERADMIN_ROLE;

  // On a phone the tab that is open can be one of those out of sight.
  useEffect(() => {
    const tabs = tabsRef.current;
    const activeTab = tabs?.querySelector("[aria-current]");
    if (activeTab) tabs.scrollLeft = activeTab.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - activeTab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="internal-dashboard section__container">
      <PageHeader title={t("admin.dashboardTitle")} backTo={SETTINGS_PATH} />
      <nav ref={tabsRef} className="page-tabs internal-dashboard__tabs" aria-label={t("admin.dashboardTitle")}>
        {TABS.filter(({ superadminOnly }) => !superadminOnly || isSuperadmin).map(({ path, labelKey }) => (
          <NavLink key={path} to={`${INTERNAL_PANEL_PATH}/${path}`} className={tabClassName}>
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
};

export default InternalDashboard;
