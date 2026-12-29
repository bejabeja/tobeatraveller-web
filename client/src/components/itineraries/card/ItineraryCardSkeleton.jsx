import "./ItineraryCardSkeleton.scss";

const ItineraryCardSkeleton = () => (
  <div className="itinerary-card itinerary-card--skeleton">
    <div className="itinerary-card__image-wrapper skeleton" />
    <div className="itinerary-card__info">
      <div className="skeleton itinerary-sk__location" />
      <div className="skeleton itinerary-sk__title" />
    </div>
  </div>
);

export default ItineraryCardSkeleton;
