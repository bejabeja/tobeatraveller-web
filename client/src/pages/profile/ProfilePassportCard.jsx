import { IoChevronForward } from "react-icons/io5";
import { Link } from "react-router-dom";
import { stampsLine } from "@tobeatraveller/shared";

// The way to their own passport: how many stamps, and the one they are closest to.
const ProfilePassportCard = ({ userId, summary, t }) => (
  <Link to={`/profile/${userId}/passport`} className="profile-view__passport">
    <span className="profile-view__passport-text">
      <strong>{t("passport.title")} · {stampsLine(t, summary.earnedCount, summary.totalCount, true)}</strong>
      {summary.nextGoal && (
        <span>
          {t(`badges.nextTip.${summary.nextGoal.family}`, {
            count: summary.nextGoal.remaining,
            next: t(`badges.${summary.nextGoal.badgeId}.name`),
          })}
        </span>
      )}
    </span>
    <IoChevronForward aria-hidden="true" />
  </Link>
);

export default ProfilePassportCard;
