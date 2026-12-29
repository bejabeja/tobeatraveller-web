import { IoChatbubbleOutline, IoChevronForwardOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

const CommentsLink = ({ itinerary }) => {
  const { t } = useTranslation();
  const count = itinerary.commentsCount ?? 0;

  return (
    <Link to={`/itinerary/${itinerary.id}/comments`} className="comments-link">
      <IoChatbubbleOutline aria-hidden="true" />
      <span className="comments-link__text">
        <strong>{t("comments.title")}{count > 0 && ` · ${count}`}</strong>
        <span className="comments-link__hint">{t("comments.placeholder")}</span>
      </span>
      <IoChevronForwardOutline aria-hidden="true" />
    </Link>
  );
};

export default CommentsLink;
