import {
  IoCardOutline,
  IoChatbubbleEllipsesOutline,
  IoChevronForward,
  IoCreateOutline,
  IoDownloadOutline,
  IoGiftOutline,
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
import AddToHomeScreenSteps from "../../components/installApp/AddToHomeScreenSteps";
import { useInstallApp } from "../../hooks/useInstallApp";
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
  const { logout, logoutConfirmation } = useLogout();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { canInstall, install, installSteps, closeInstallSteps } = useInstallApp();

  const isPremium = billingEnabled && !!userMe?.isPremium;

  // The menu behind the phone's "Me" tab. Each place has its own part: the profile is what
  // others see, editing it changes that, the settings hold what is private, and the tools
  // have their own tab. Logout only here on a phone, since the Topbar has it on wider screens.
  const links = [
    ...(userMe?.id ? [{ to: `/profile/edit/${userMe.id}`, Icon: IoCreateOutline, label: t("profile.editProfile") }] : []),
    { to: "/settings", Icon: IoSettingsOutline, label: t("settings.title") },
    { onClick: () => setFeedbackOpen(true), Icon: IoChatbubbleEllipsesOutline, label: t("feedback.entry") },
    { to: "/contact", Icon: IoMailOutline, label: t("settings.contactUs") },
    { onClick: logout, Icon: GoSignOut, label: t("auth.logout"), mobileOnly: true },
  ];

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

      {canInstall && (
        <button type="button" className="account__upsell" onClick={install}>
          <IoDownloadOutline className="account__upsell-icon" aria-hidden="true" />
          <div>
            <p className="account__upsell-title">{t("installApp.title")}</p>
            <p className="account__upsell-desc">{t("installApp.desc")}</p>
          </div>
          <IoChevronForward className="account__upsell-arrow" aria-hidden="true" />
        </button>
      )}
      <AddToHomeScreenSteps platform={installSteps} onClose={closeInstallSteps} />
      {logoutConfirmation}

      <Link to="/invite" className="account__upsell">
        <IoGiftOutline className="account__upsell-icon" aria-hidden="true" />
        <div>
          <p className="account__upsell-title">{t("referral.accountCardTitle")}</p>
          <p className="account__upsell-desc">{t(betaWording ? "referral.betaAccountCardDesc" : "referral.accountCardDesc")}</p>
        </div>
        <IoChevronForward className="account__upsell-arrow" aria-hidden="true" />
      </Link>

      <ul className="account__links">
        {links.map(({ to, onClick, Icon, label, mobileOnly }) => {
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
      <FeedbackDialog isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </section>
  );
};

export default Account;
