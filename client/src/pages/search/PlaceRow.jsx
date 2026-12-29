import { useTranslation } from "react-i18next";
import { IoLocationOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import Highlight from "../../components/highlight/Highlight";
import { exploreDestinationPath } from "../../utils/exploreUrlState";
import { tripPlace } from "../../utils/tripPlace";

const PlaceRow = ({ place, query }) => {
  const { t, i18n } = useTranslation();

  return (
    <li>
      <Link to={exploreDestinationPath(place.name)} className="place-row">
        <IoLocationOutline className="place-row__icon" aria-hidden="true" />
        <span className="place-row__name"><Highlight text={tripPlace(place, i18n.language)} query={query} /></span>
        <span className="place-row__count">{place.count} {t("explore.routeWord", { count: place.count })}</span>
      </Link>
    </li>
  );
};

export default PlaceRow;
