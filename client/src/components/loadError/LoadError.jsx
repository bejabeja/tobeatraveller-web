import { useTranslation } from "react-i18next";
import { IoCloudOfflineOutline } from "react-icons/io5";
import EmptyState from "../emptyState/EmptyState";

const LoadError = ({ message, onRetry, retryLabel }) => {
  const { t } = useTranslation();

  return (
    <EmptyState role="alert" Icon={IoCloudOfflineOutline} text={message}>
      {onRetry && (
        <button type="button" className="btn btn--secondary" onClick={onRetry}>
          {retryLabel ?? t("common.retry")}
        </button>
      )}
    </EmptyState>
  );
};

export default LoadError;
