import {
  IoBookOutline,
  IoBriefcaseOutline,
  IoCardOutline,
  IoCartOutline,
  IoChatbubbleEllipsesOutline,
  IoChevronForward,
  IoGiftOutline,
  IoJournalOutline,
  IoMailOutline,
  IoSettingsOutline,
  IoSparkles,
} from "react-icons/io5";
import { GoSignOut } from "react-icons/go";
import { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import FeedbackDialog from "../../components/feedback/FeedbackDialog";
import { useLogout } from "../../hooks/useLogout";
import { selectBillingConfirmedOff, selectBillingEnabled } from "@tobeatraveller/shared";
import { selectMe } from "../../store/user/userInfoSelectors";
import { generateAvatar } from "../../utils/constants/constants";
import { optimizedCloudinaryUrl } from "../../utils/cloudinaryUrl";
import "./Account.scss";

const Account = () => {
  const { t } = useTranslation();
  const userMe = useSelector(selectMe);
  const billingEnabled = useSelector(selectBillingEnabled);
  const betaWording = useSelector(selectBillingConfirmedOff);
  const logout = useLogout();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const isPremium = billingEnabled && !!userMe?.isPremium;

  // This page is the sole destination for the mobile bottom-nav's "Me" tab
  // (no more intermediate quick-menu in between, see Navbar.jsx), so it
  // needs to cover everything: profile-y links plus the premium tools and
  // logout. On screens >=480px those last two groups are hidden (see
  // .account__link-item--mobile-only) because the desktop sidebar already
  // lists the tools and the Topbar's account menu already has logout.
  // Grouped into titled sections (like iOS Settings/Airbnb's account page)
  // rather than one flat list.
  const sections = [
    {
      title: t("nav.yourTools"),
      mobileOnly: true,
      items: [
        { to: "/van-log", Icon: IoBookOutline, label: t("nav.vanLog") },
        { to: "/supplies", Icon: IoCartOutline, label: t("nav.supplies") },
        { to: "/packing-checklist", Icon: IoBriefcaseOutline, label: t("nav.packingChecklist") },
        { to: "/life-diary", Icon: IoJournalOutline, label: t("nav.lifeDiary") },
      ],
    },
    {
      items: [
        { to: "/settings", Icon: IoSettingsOutline, label: t("settings.title") },
        { onClick: () => setFeedbackOpen(true), Icon: IoChatbubbleEllipsesOutline, label: t("feedback.entry") },
        { to: "/contact", Icon: IoMailOutline, label: t("settings.contactUs") },
        { onClick: logout, Icon: GoSignOut, label: t("auth.logout"), mobileOnly: true },
      ],
    },
  ];

  const renderSection = (section, key) => (
    <div
      key={key}
      className={`account__section${section.mobileOnly ? " account__section--mobile-only" : ""}`}
    >
      {section.title && <h3 className="account__section-title">{section.title}</h3>}
      <ul className="account__links">
        {section.items.map(({ to, onClick, Icon, label, mobileOnly }) => {
          const content = (
            <>
              <Icon className="account__link-icon" aria-hidden="true" />
              <span className="account__link-label">{label}</span>
              <IoChevronForward className="account__link-arrow" aria-hidden="true" />
            </>
          );
          return (
            <li key={to ?? label} className={mobileOnly ? "account__link-item--mobile-only" : undefined}>
              {to ? (
                <Link to={to} className="account__link">{content}</Link>
              ) : (
                <button type="button" className="account__link" onClick={onClick}>{content}</button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <section className="account">
      {/* The card itself is the profile shortcut (Instagram/X/TikTok pattern):
          tapping your own avatar/username is expected to open your profile,
          not just display it. */}
      {!userMe ? (
        // Only the header and the plan depend on the account: the links below are already there.
        <div role="status" aria-busy="true" aria-label={t("common.loading")}>
          <div className="account__header">
            <div className="skeleton account__avatar" />
            <div className="skeleton skeleton--text account__username-skeleton" />
          </div>
          <div className="skeleton account__upsell account__upsell-skeleton" />
        </div>
      ) : (
        <Link to={`/profile/${userMe.id}`} className="account__header">
          <img
            src={optimizedCloudinaryUrl(userMe.avatarUrl, { width: 64 }) || generateAvatar(userMe.username)}
            alt={userMe.username}
            className="account__avatar"
          />
          <div>
            <p className="account__username">@{userMe.username}</p>
            {isPremium && <span className="account__premium-badge">{t("admin.premium")}</span>}
          </div>
          <IoChevronForward className="account__header-arrow" aria-hidden="true" />
        </Link>
      )}

      {userMe && betaWording && (
        <Link to="/subscription" className="account__upsell">
          <IoSparkles className="account__upsell-icon" aria-hidden="true" />
          <div>
            <p className="account__upsell-title">{t("subscription.betaNoticeTitle")}</p>
            <p className="account__upsell-desc">{t("subscription.betaNoticeDesc")}</p>
          </div>
          <IoChevronForward className="account__upsell-arrow" aria-hidden="true" />
        </Link>
      )}
      {billingEnabled && userMe && !isPremium && (
        <Link to="/subscription" className="account__upsell">
          <IoSparkles className="account__upsell-icon" aria-hidden="true" />
          <div>
            <p className="account__upsell-title">{t("subscription.title")}</p>
            <p className="account__upsell-desc">{t("subscription.subtitle")}</p>
          </div>
          <IoChevronForward className="account__upsell-arrow" aria-hidden="true" />
        </Link>
      )}
      {userMe && isPremium && (
        <Link to="/subscription" className="account__upsell account__upsell--premium">
          <IoCardOutline className="account__upsell-icon" aria-hidden="true" />
          <div>
            <p className="account__upsell-title">{t("subscription.manageLink")}</p>
          </div>
          <IoChevronForward className="account__upsell-arrow" aria-hidden="true" />
        </Link>
      )}

      <Link to="/invite" className="account__upsell">
        <IoGiftOutline className="account__upsell-icon" aria-hidden="true" />
        <div>
          <p className="account__upsell-title">{t("referral.accountCardTitle")}</p>
          <p className="account__upsell-desc">{t(betaWording ? "referral.betaAccountCardDesc" : "referral.accountCardDesc")}</p>
        </div>
        <IoChevronForward className="account__upsell-arrow" aria-hidden="true" />
      </Link>

      {sections.map((section, i) => renderSection(section, section.title ?? i))}
      <FeedbackDialog isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </section>
  );
};

export default Account;
