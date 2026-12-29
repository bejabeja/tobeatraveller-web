import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Highlight from "../../components/highlight/Highlight";
import { optimizedImageUrl } from "../../utils/imageUrl";
import { tripPlace } from "../../utils/tripPlace";
import "./RouteRow.scss";

const ROW_PHOTO_WIDTH = 160;

const RouteRow = ({ route, isSelected = false, onSelect, highlight = "", showVisibility = false, photoWidth = ROW_PHOTO_WIDTH }) => {
  const { t, i18n } = useTranslation();
  const rowRef = useRef(null);
  // For the recordings of the screen: a private trip is not, nor what they typed, told by its match.
  const isReadable = route.isPublic !== false && !highlight;
  const visibility = showVisibility && t(route.isPublic ? "itinerary.publicBadge" : "itinerary.privateBadge");

  // Chosen on the map, its row may be further down the list. Only the list moves, not the page.
  useEffect(() => {
    const row = rowRef.current;
    const list = row?.parentElement;
    if (!isSelected || !list) return;
    const isAbove = row.offsetTop < list.scrollTop;
    const isBelow = row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight;
    if (isAbove || isBelow) list.scrollTop = row.offsetTop;
  }, [isSelected]);

  return (
    <li ref={rowRef} data-readable={isReadable || undefined} className={`route-row${isSelected ? " route-row--selected" : ""}`}>
      <Link
        to={`/itinerary/${route.id}`}
        className="route-row__link"
        onMouseEnter={() => onSelect?.(route.id)}
        onFocus={() => onSelect?.(route.id)}
      >
        {route.photoUrl
          ? <img src={optimizedImageUrl(route.photoUrl, { width: photoWidth })} alt="" loading="lazy" className="route-row__photo" />
          : <span className="route-row__photo" aria-hidden="true" />}
        <span className="route-row__text">
          <span className="route-row__place">
            <Highlight
              text={[tripPlace(route.location, i18n.language), t("itineraryForm.dayCount", { count: route.tripTotalDays }), visibility].filter(Boolean).join(" · ")}
              query={highlight}
            />
          </span>
          <strong className="route-row__title">{route.title}</strong>
        </span>
      </Link>
    </li>
  );
};

export default RouteRow;
