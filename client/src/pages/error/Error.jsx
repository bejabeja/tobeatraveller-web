import { IoAlertCircleOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import "./StatusPage.scss";

const Error = ({ message, onRetry }) => {
  const { t } = useTranslation();

  return (
    <div className="status-page section__container">
      <IoAlertCircleOutline className="status-page__icon" aria-hidden="true" />
      <h1 className="status-page__title">{t("errors.title")}</h1>
      <p className="status-page__text">{message || t("errors.somethingWrong")}</p>
      <div className="status-page__actions">
        {onRetry && (
          <button type="button" className="btn btn--primary" onClick={onRetry}>
            {t("common.retry")}
          </button>
        )}
        <Link to="/" className="btn btn--secondary">
          {t("errors.backHome")}
        </Link>
      </div>
    </div>
  );
};

export default Error;
