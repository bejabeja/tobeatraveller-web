import { IoLockClosedOutline } from "react-icons/io5";
import { formatDate } from "@tobeatraveller/shared";
import BrandMark from "../../components/brandMark/BrandMark";

const STAMP_DATE = { day: "numeric", month: "short", year: "numeric" };

const isOnlySeenByOwner = ({ earnedAt, isPrivate, visibleToOthers }) => Boolean(earnedAt) && (isPrivate || visibleToOthers === false);

const Stamp = ({ achievement, language, t }) => {
  const { id, family, earnedAt, current, threshold } = achievement;
  const name = t(`badges.${id}.name`);
  const isInProgress = !earnedAt && current != null;
  const reached = Math.min(current ?? 0, threshold);

  return (
    <li data-private={isOnlySeenByOwner(achievement) || undefined} className={`passport__stamp${earnedAt ? "" : " passport__stamp--locked"}`}>
      <span className="passport__stamp-seal" {...(earnedAt ? {} : { role: "img", "aria-label": t("passport.locked") })}>
        <BrandMark />
      </span>
      <strong className="passport__stamp-name">{name}</strong>
      <span className="passport__stamp-detail">
        {earnedAt && formatDate(earnedAt, language, STAMP_DATE)}
        {isInProgress && t(`passport.progress.${family}`, { current: reached, count: threshold })}
        {!earnedAt && !isInProgress && t(`badges.${id}.goal`)}
      </span>
      {isInProgress && (
        <span className="passport__progress" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={reached}>
          <span className="passport__progress-fill" style={{ width: `${(reached / threshold) * 100}%` }} />
        </span>
      )}
      {isOnlySeenByOwner(achievement) && (
        <span className="passport__stamp-private" role="img" aria-label={t("badges.onlyYou")}><IoLockClosedOutline aria-hidden="true" /></span>
      )}
    </li>
  );
};

// The stamps earned first, then those still to get.
const PassportStamps = ({ achievements, language, t }) => {
  const stamps = [...achievements].sort((a, b) => Number(Boolean(b.earnedAt)) - Number(Boolean(a.earnedAt)));

  return (
    <section className="passport__section passport__section--stamps" aria-labelledby="passport-stamps">
      <h2 id="passport-stamps" className="passport__section-title">{t("passport.stampsTitle")}</h2>
      <ul className="passport__stamps">
        {stamps.map((achievement) => <Stamp key={achievement.id} achievement={achievement} language={language} t={t} />)}
      </ul>
      {achievements.some(isOnlySeenByOwner) && (
        <p className="passport__hint"><IoLockClosedOutline aria-hidden="true" /> {t("passport.privateStampsLegend")}</p>
      )}
    </section>
  );
};

export default PassportStamps;
