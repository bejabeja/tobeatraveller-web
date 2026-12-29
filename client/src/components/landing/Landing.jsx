import { useTranslation } from "react-i18next";
import { IoLocationOutline } from "react-icons/io5";
import { LuDollarSign, LuListChecks, LuShoppingBasket } from "react-icons/lu";
import { Link } from "react-router-dom";
import "./Landing.scss";

const FEATURES = [
  { id: "expenses", Icon: LuDollarSign },
  { id: "routes", Icon: IoLocationOutline },
  { id: "supplies", Icon: LuShoppingBasket },
  { id: "checklists", Icon: LuListChecks },
];

// The home page of whoever has no account yet: what the app does and how to start.
const Landing = () => {
  const { t } = useTranslation();

  return (
    <div className="section__container landing">
      <section className="landing__hero">
        <div>
          <h1 className="landing__title">{t("landing.title")}</h1>
          <p className="landing__text">{t("landing.text")}</p>
          <div className="landing__actions">
            <Link to="/register" className="btn btn--primary">{t("landing.create")}</Link>
            <Link to="/explore" className="btn btn--secondary">{t("landing.browse")}</Link>
          </div>
          <p className="landing__note">{t("landing.note")}</p>
        </div>
        <div className="landing__photo" aria-hidden="true" />
      </section>

      <ul className="landing__features">
        {FEATURES.map(({ id, Icon }) => (
          <li key={id} className="landing__feature">
            <Icon className="landing__feature-icon" aria-hidden="true" />
            <h2 className="landing__feature-title">{t(`landing.${id}Title`)}</h2>
            <p className="landing__feature-text">{t(`landing.${id}Text`)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Landing;
