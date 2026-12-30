import { useTranslation } from "react-i18next";
import { ownCoverPhotoUrl } from "@tobeatraveller/shared";
import { heroImage } from "../../utils/constants/constants";
import { optimizedImageUrl } from "../../utils/imageUrl";
import { tripBudget, tripDistance } from "../../utils/tripFigures";
import SaveTrip from "./SaveTrip";

const PHOTO_WIDTH = 96;

// Keeps the copy button at hand down a long route, from a tablet up: on a phone it is always at the bottom.
const SaveTripBar = ({ itinerary, author }) => {
  const { t, i18n } = useTranslation();
  const facts = [
    itinerary.tripTotalDays > 0 && t("itineraryForm.dayCount", { count: itinerary.tripTotalDays }),
    tripDistance(itinerary, t, i18n.language),
    tripBudget(itinerary, i18n.language),
    t("guest.saveNote"),
  ].filter(Boolean);

  return (
    <div className="save-trip-bar" role="region" aria-label={itinerary.title}>
      <div className="save-trip-bar__content">
        <img src={optimizedImageUrl(ownCoverPhotoUrl(itinerary), { width: PHOTO_WIDTH }) || heroImage} alt="" className="save-trip-bar__photo" />
        <div className="save-trip-bar__texts">
          <p className="save-trip-bar__title">{itinerary.title}</p>
          <p className="save-trip-bar__facts">{facts.join(" · ")}</p>
        </div>
        <SaveTrip itinerary={itinerary} author={author} withNote={false} />
      </div>
    </div>
  );
};

export default SaveTripBar;
