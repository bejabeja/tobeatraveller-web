import { IoNotificationsOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { greetingName, selectUnreadCount } from "@tobeatraveller/shared";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { selectMe } from "../../store/user/userInfoSelectors";
import "./HomeGreeting.scss";

const HomeGreeting = ({ isStarting }) => {
  const { t } = useTranslation();
  const userMe = useSelector(selectMe);
  // The session's user is there from the start; the full profile comes a
  // moment later, and until then the greeting read "Hello, !".
  const authUser = useSelector(selectAuthUser);
  const unreadCount = useSelector(selectUnreadCount);

  return (
    <header className="home-greeting">
      <h1 className="home-greeting__title">
        {t("home.heroGreeting", { username: greetingName({ name: userMe?.name, username: userMe?.username ?? authUser?.username }) })}
      </h1>
      <Link
        to="/notifications"
        className="home-greeting__bell"
        aria-label={unreadCount > 0 ? `${t("nav.notifications")}, ${t("notifications.newCount", { count: unreadCount })}` : t("nav.notifications")}
      >
        <IoNotificationsOutline aria-hidden="true" />
        {unreadCount > 0 && <span className="home-greeting__dot" aria-hidden="true" />}
      </Link>
      {isStarting && <p className="home-greeting__text">{t("firstSteps.intro")}</p>}
    </header>
  );
};

export default HomeGreeting;
