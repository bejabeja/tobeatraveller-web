import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  IoCalendarOutline, IoChatbubbleOutline, IoEarthOutline, IoGiftOutline, IoHeartOutline, IoMegaphoneOutline, IoPersonAddOutline, IoRibbonOutline,
} from "react-icons/io5";
import { LuListChecks } from "react-icons/lu";
import { VanIcon } from "../../assets/icons";
import { useDispatch } from "react-redux";
import { countryName, formatTimeAgo, passportSharePath, readNotification, RECAP_SOURCES } from "@tobeatraveller/shared";
import { recapPath } from "../recap/recapPath";
import "./NotificationItem.scss";

const COMMENT_TYPES = ["comment", "comment_reply"];

const TYPE_ICONS = {
  follow: IoPersonAddOutline,
  like: IoHeartOutline,
  comment: IoChatbubbleOutline,
  comment_reply: IoChatbubbleOutline,
  referral_reward: IoGiftOutline,
  badge_earned: IoRibbonOutline,
  recap_ready: IoCalendarOutline,
  trip_packing: LuListChecks,
  maintenance_due: VanIcon,
  country_stamp: IoEarthOutline,
  friend_stamp: IoEarthOutline,
  admin_notice: IoMegaphoneOutline,
};

// Shared by the full notifications page and the Topbar's notifications
// panel, so the row markup and the type-to-sentence logic stay in one
// place instead of drifting apart between the two surfaces.
const NotificationItem = ({ notification: n, onClick }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const Icon = TYPE_ICONS[n.type] ?? IoMegaphoneOutline;

  const others = n.count > 1 && t("notifications.andOthers", { count: n.count - 1 });
  const verb = (key) => t(`notifications.${n.count > 1 ? `${key}Plural` : key}`);

  const TYPE_LABELS = {
    follow:  () => <><strong>@{n.actor?.username}</strong>{others}{verb("startedFollowing")}</>,
    like:    () => <><strong>@{n.actor?.username}</strong>{others}{verb("liked")}<em>{n.itinerary?.title}</em></>,
    comment: () => <><strong>@{n.actor?.username}</strong>{others}{verb("commented")}<em>{n.itinerary?.title}</em></>,
    comment_reply: () => <><strong>@{n.actor?.username}</strong>{others}{verb("repliedToYou")}<em>{n.itinerary?.title}</em></>,
    referral_reward: () => <>{t("notifications.referralRewardPrefix")} <strong>@{n.actor?.username}</strong> {t("notifications.referralRewardSuffix")}</>,
    badge_earned: () => <>{t("notifications.badgeEarned")}<strong>{t(`badges.${n.badgeId}.name`)}</strong></>,
    recap_ready: () => <>{t("notifications.recapReady")}<strong>{t("notifications.recapReadyCta")}</strong></>,
    trip_packing: () => <><strong>{n.itinerary?.title}</strong>{t("notifications.tripPacking")}</>,
    maintenance_due: () => <>{t("notifications.maintenanceDue")}</>,
    country_stamp: () => <>{t("notifications.countryStamp")}<strong>{countryName(n.countryCode, i18n.language)}</strong></>,
    friend_stamp: () => (n.countryCode
      ? <><strong>@{n.actor?.username}</strong>{others}{verb("friendAddedCountry")}<strong>{countryName(n.countryCode, i18n.language)}</strong></>
      : <><strong>@{n.actor?.username}</strong>{others}{verb("friendEarnedBadge")}<strong>{t(`badges.${n.badgeId}.name`)}</strong></>),
    // Free text written by staff, not a translated template; the sender's
    // personal account isn't shown.
    admin_notice: () => <>{n.message}</>,
  };
  const label = TYPE_LABELS[n.type]?.();

  // A badge or country notification's actor is the user who earned it, and
  // it opens their passport ready to share: that's when they most want to.
  // A friend's one opens that friend's passport instead.
  const href = n.type === "follow"
    ? `/profile/${n.actor?.id}`
    : n.type === "friend_stamp"
      ? `/profile/${n.actor?.id}/passport`
      : n.type === "badge_earned" || n.type === "country_stamp"
        ? passportSharePath(n.actor?.id, {
          withAchievements: n.type === "badge_earned",
          moment: n.type === "badge_earned" ? { badgeId: n.badgeId } : { countryCode: n.countryCode },
        })
        : n.type === "recap_ready"
          ? recapPath(RECAP_SOURCES.NOTIFICATION)
          : n.type === "referral_reward"
            ? "/invite"
            : n.type === "maintenance_due"
              ? "/vehicle"
              : n.type === "admin_notice"
                ? "#"
                : n.itinerary?.id
                  ? `/itinerary/${n.itinerary.id}${COMMENT_TYPES.includes(n.type) && n.commentId ? `/comments#comment-${n.commentId}` : ""}`
                  : "#";

  const open = () => {
    if (!n.isRead) dispatch(readNotification(n.id));
    onClick?.();
  };

  return (
    <Link to={href} className={`notif-item${n.isRead ? "" : " notif-item--unread"}`} onClick={open}>
      <span className="notif-item__icon" aria-hidden="true"><Icon /></span>
      <div className="notif-item__body">
        <p className="notif-item__text">{label}</p>
        <span className="notif-item__time">{n.lastActivityAt ? formatTimeAgo(t, n.lastActivityAt) : n.postedAgo}</span>
      </div>
      {!n.isRead && <span className="notif-item__dot" aria-hidden="true" />}
    </Link>
  );
};

export default NotificationItem;

// One row as it will look, while the notifications arrive.
export const NotificationItemSkeleton = () => (
  <div className="notif-item notif-item--skeleton" aria-hidden="true">
    <div className="skeleton notif-item__icon" />
    <div className="notif-item__body">
      <div className="skeleton notif-item__line-skeleton" />
      <div className="skeleton notif-item__line-skeleton notif-item__line-skeleton--short" />
    </div>
  </div>
);
