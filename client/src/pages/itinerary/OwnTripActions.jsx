import { IoGlobeOutline, IoLockClosedOutline, IoShareSocialOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import Notice from "../../components/notice/Notice";
import { tripEditPath } from "../../utils/tripEditPath";

// What the one who made the trip can do with it. `isAsking` is while the page asks something else
// of them (to publish it, to add its places): that is the main button then, and is not said twice.
// `onShare` is left out where the cover already has it.
const OwnTripActions = ({ itinerary, isAsking, onSetPublic, isChangingVisibility, onShare }) => {
  const { t } = useTranslation();
  const isPublic = itinerary.isPublic !== false;

  return (
    <div className="own-trip">
      <div className="own-trip__actions">
        <Link to={tripEditPath(itinerary)} className={`btn ${isAsking ? "btn--secondary" : "btn--primary"}`}>
          {t("itinerary.editItinerary")}
        </Link>
        {!isAsking && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => onSetPublic(!isPublic)} disabled={isChangingVisibility}>
            {isPublic ? <IoLockClosedOutline aria-hidden="true" /> : <IoGlobeOutline aria-hidden="true" />}
            {t(isPublic ? "itinerary.makePrivate" : "itinerary.makePublic")}
          </button>
        )}
        {onShare && isPublic && !isAsking && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={onShare}>
            <IoShareSocialOutline aria-hidden="true" /> {t("itinerary.share")}
          </button>
        )}
      </div>
      {!isAsking && (
        <Notice kind="done" Icon={isPublic ? IoGlobeOutline : IoLockClosedOutline}>
          {t(isPublic ? "itinerary.publicNotice" : "itinerary.privateNotice")}
        </Notice>
      )}
    </div>
  );
};

export default OwnTripActions;
