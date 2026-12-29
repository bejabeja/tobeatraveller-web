import { Link } from "react-router-dom";
import LoadError from "../../components/loadError/LoadError";
import { usePassportLeaderboard } from "../../hooks/usePassportLeaderboard";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { generateAvatar } from "../../utils/constants/constants";
import { optimizedImageUrl } from "../../utils/imageUrl";

const LEADERBOARD_AVATAR_WIDTH = 80;

// The owner among the people they follow, by countries from public trips. Their own
// private ones (private trips, expenses, diary) never rank anyone, so the countries
// above can be more than their row here: `privateCountries` says how many and why.
const PassportLeaderboard = ({ privateCountries, t }) => {
  const { leaderboard, loading, error, reload } = usePassportLeaderboard(true);
  if (loading) return null;

  return (
    <section className="passport__section" aria-labelledby="passport-leaderboard">
      <h2 id="passport-leaderboard" className="passport__section-title">{t("passport.leaderboardTitle")}</h2>
      <p className="passport__hint">{t("passport.leaderboardHint")}</p>
      {error && <LoadError message={t("passport.leaderboardError")} onRetry={reload} />}
      {leaderboard && !leaderboard.followsAnyone && (
        <p className="passport__hint">
          {t("passport.leaderboardEmpty")}{" "}
          <Link to="/explore/people">{t("passport.leaderboardExplore")}</Link>
        </p>
      )}
      {leaderboard?.followsAnyone && (
        <ol className="passport__leaderboard">
          {leaderboard.entries.map(({ user, countries, rank, isMe }) => {
            const content = (
              <>
                <span className="passport__leaderboard-rank">{rank}</span>
                <img
                  className="passport__leaderboard-avatar"
                  src={optimizedImageUrl(user.avatarUrl, { width: LEADERBOARD_AVATAR_WIDTH }) || generateAvatar(user.username)}
                  alt=""
                  loading="lazy"
                />
                <span className="passport__leaderboard-name">{isMe ? t("passport.leaderboardYou") : `@${user.username}`}</span>
                <span className="passport__leaderboard-count">{t("passport.countriesCount", { count: countries })}</span>
              </>
            );
            return (
              <li key={user.id} className={`passport__leaderboard-row${isMe ? " passport__leaderboard-row--me" : ""}`}>
                {/* Their own row isn't a link: it's the page they're on. */}
                {isMe ? (
                  <div className="passport__leaderboard-link">{content}</div>
                ) : (
                  <Link
                    to={`/profile/${user.id}/passport`}
                    className="passport__leaderboard-link"
                    onClick={() => trackEvent(ANALYTICS_EVENTS.PASSPORT_LEADERBOARD_CLICKED, { rank })}
                  >
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {leaderboard?.followsAnyone && privateCountries > 0 && (
        <p className="passport__hint">{t("passport.leaderboardPrivateNote", { count: privateCountries })}</p>
      )}
    </section>
  );
};

export default PassportLeaderboard;
