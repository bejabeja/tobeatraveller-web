import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { IoSearchOutline, IoSparklesOutline } from "react-icons/io5";
import EmptyState from "../emptyState/EmptyState";

// A search with no route is never a dead end: it leads to plan that route with AI, or to them all.
// `children` is that second way out.
const NothingFound = ({ title, text, children }) => {
  const { t } = useTranslation();

  return (
    <EmptyState role="status" Icon={IoSearchOutline} title={title} text={text}>
      <Link to="/create-itinerary" state={{ withAI: true }} className="btn btn--primary">
        <IoSparklesOutline aria-hidden="true" /> {t("search.planWithAI")}
      </Link>
      {children}
    </EmptyState>
  );
};

export default NothingFound;
