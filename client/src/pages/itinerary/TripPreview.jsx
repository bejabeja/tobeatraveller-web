import { ownCoverPhotoUrl } from "@tobeatraveller/shared";
import { heroImage } from "../../utils/constants/constants";
import { optimizedImageUrl } from "../../utils/imageUrl";
import "./TripPreview.scss";

// A trip in one line, its cover and its name, for the sheets that act on it.
const TripPreview = ({ itinerary, caption, detail }) => (
  <div className="trip-preview">
    <img className="trip-preview__cover" src={optimizedImageUrl(ownCoverPhotoUrl(itinerary), { width: 200 }) || heroImage} alt="" />
    <div className="trip-preview__text">
      {caption && <span className="trip-preview__detail">{caption}</span>}
      <strong className="trip-preview__title">{itinerary.title}</strong>
      {detail && <span className="trip-preview__detail">{detail}</span>}
    </div>
  </div>
);

export default TripPreview;
