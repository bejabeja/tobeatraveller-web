import { useTranslation } from "react-i18next";
import { IoCloudOfflineOutline } from "react-icons/io5";
import "./LoadError.scss";

const LoadError = ({ message, onRetry, retryLabel }) => {
  const { t } = useTranslation();

  return (
    <div className="load-error" role="alert">
      <IoCloudOfflineOutline className="load-error__icon" aria-hidden="true" />
      <p className="load-error__message">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn--secondary load-error__retry" onClick={onRetry}>
          {retryLabel ?? t("common.retry")}
        </button>
      )}
    </div>
  );
};

export default LoadError;
