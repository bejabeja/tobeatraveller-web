import { IoBookmark, IoBookmarkOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useSaveTrip } from "../../hooks/useSaveTrip";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import JoinSheet from "./JoinSheet";

// The one thing to do with someone else's route: keep it.
const SaveTrip = ({ itinerary }) => {
  const { t } = useTranslation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { save, isSaving, isJoining, stopJoining } = useSaveTrip(itinerary.id);

  if (itinerary.savedTripId) {
    return (
      <div className="itinerary__main-action">
        <Link to={`/itinerary/${itinerary.savedTripId}`} className="btn btn--primary">
          <IoBookmark aria-hidden="true" /> {t("itinerary.openSavedTrip")}
        </Link>
      </div>
    );
  }

  return (
    <div className="itinerary__main-action">
      <button type="button" className="btn btn--primary" onClick={save} disabled={isSaving}>
        <IoBookmarkOutline aria-hidden="true" /> {t(isSaving ? "common.saving" : "itinerary.saveToMyTrips")}
      </button>
      {!isAuthenticated && <p className="itinerary__save-note">{t("guest.saveNote")}</p>}
      {isJoining && <JoinSheet itinerary={itinerary} onClose={stopJoining} />}
    </div>
  );
};

export default SaveTrip;
