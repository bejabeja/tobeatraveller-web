import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import BrandMark from "../../components/brandMark/BrandMark";
import { usePageMeta } from "../../hooks/usePageMeta";
import "./StatusPage.scss";

const NotFound = ({ message }) => {
  const { t } = useTranslation();
  const text = message || t("errors.wrongWayText");
  usePageMeta({ title: t("errors.pageNotFoundTitle"), description: text });

  return (
    <div className="status-page section__container">
      <BrandMark className="status-page__mark" />
      <p className="status-page__label">{t("errors.code404")}</p>
      <h1 className="status-page__title">{t("errors.wrongWayTitle")}</h1>
      <p className="status-page__text">{text}</p>
      <div className="status-page__actions">
        <Link to="/explore" className="btn btn--primary">{t("errors.seeRoutes")}</Link>
        <Link to="/" className="btn btn--secondary">{t("errors.backHome")}</Link>
      </div>
    </div>
  );
};

export default NotFound;
