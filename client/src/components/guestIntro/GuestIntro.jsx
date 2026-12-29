import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { returnToState } from "../../utils/returnTo";
import BrandMark from "../brandMark/BrandMark";
import "./GuestIntro.scss";

// What the app is, for whoever opens a route from a link and has never seen it.
const GuestIntro = () => {
  const { t } = useTranslation();
  const location = useLocation();

  return (
    <aside className="guest-intro" aria-labelledby="guest-intro-title">
      <BrandMark className="guest-intro__mark" />
      <div className="guest-intro__text">
        <h2 id="guest-intro-title" className="guest-intro__title">{t("guest.title")}</h2>
        <p>{t("guest.text")}</p>
      </div>
      <Link to="/register" state={returnToState(location)} className="btn btn--link">{t("guest.create")}</Link>
    </aside>
  );
};

export default GuestIntro;
