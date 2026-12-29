import { IoSparkles } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useIsPhone } from "../../hooks/useScreen";
import "./ToolPage.scss";

const PLANS_LINK = "/subscription#subscription-plans";

// The top of every tool page (Expenses, shopping list, diary, packing): its
// title, the free plan's usage and its main action. Once the free limit is
// reached, the action leads to Premium instead of opening a form that could
// only say "limit reached". `children` sits next to the title (the packing
// progress). `description` says in one line what the tool is for.
// `actionName` is the action in full, where its label is cut short to fit a phone.
const ToolHeader = ({ title, description, usage, usageLabel, actionLabel, actionName, ActionIcon, onAction, secondaryAction = false, children }) => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const atFreeLimit = !!usage?.limited && usage.used >= usage.limit;

  return (
    <div className="tool-header">
      <div className="tool-header__titles">
        <h1 className="tool-header__title">{title}</h1>
        {usage?.limited && (
          <Link to={PLANS_LINK} className={`tool-header__usage${atFreeLimit ? " tool-header__usage--full" : ""}`}>
            {usageLabel}
          </Link>
        )}
        {children}
      </div>
      {atFreeLimit ? (
        <Link to={PLANS_LINK} className="btn btn--primary tool-header__action">
          <IoSparkles aria-hidden="true" /> {t("tools.unlockMore")}
        </Link>
      ) : onAction && (
        <button type="button" className={`btn ${secondaryAction ? "btn--secondary" : "btn--primary"} tool-header__action`} onClick={onAction} aria-label={actionName}>
          {ActionIcon && <ActionIcon aria-hidden="true" />} {isPhone ? actionLabel : actionName ?? actionLabel}
        </button>
      )}
      {description && <p className="tool-header__description">{description}</p>}
    </div>
  );
};

export default ToolHeader;
