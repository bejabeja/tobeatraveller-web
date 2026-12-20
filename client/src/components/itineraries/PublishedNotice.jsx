import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import "./PublishedNotice.scss";

// Right after creating a trip, the best moment to show it: whoever just made
// it is the one most likely to send it to someone.
const PublishedNotice = ({ isPublic, hasPlaces, addPlacesPath, onPublish, isPublishing, onShare, onDismiss }) => {
  const { t } = useTranslation();
  // A trip without places would show empty in Explore, and the API turns it down: the way on is to add them first.
  const needsPlaces = !isPublic && !hasPlaces;
  const textKey = isPublic
    ? "itinerary.publishedText"
    : needsPlaces ? "itinerary.createdEmptyText" : "itinerary.createdPrivatePublishText";

  return (
    <section className="published-notice" role="status" aria-labelledby="published-notice-title">
      <h2 id="published-notice-title" className="published-notice__title">
        {t(isPublic ? "itinerary.publishedTitle" : "itinerary.createdPrivateTitle")}
      </h2>
      <p className="published-notice__text">
        {t(textKey)}
      </p>
      <div className="published-notice__actions">
        {isPublic ? (
          <button type="button" className="btn btn--primary" onClick={onShare}>{t("itinerary.publishedShare")}</button>
        ) : needsPlaces ? (
          <Link to={addPlacesPath} className="btn btn--primary">{t("itinerary.addPlaces")}</Link>
        ) : (
          <button type="button" className="btn btn--primary" onClick={onPublish} disabled={isPublishing}>
            {t("itinerary.createdPrivatePublish")}
          </button>
        )}
        <button type="button" className="btn btn--ghost" onClick={onDismiss}>{t("itinerary.publishedDismiss")}</button>
      </div>
    </section>
  );
};

export default PublishedNotice;
