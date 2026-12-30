import { useState } from "react";
import { IoBookmark, IoBookmarkOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { useSaveTrip } from "../../hooks/useSaveTrip";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import { copiedTripPath, draftOfTrip, readCopiedTrip, saveCopiedTrip } from "../../utils/copiedTripStorage";

// The one thing to do with someone else's route: keep it. Without an account it is copied to this
// browser, to be changed there first.
const SaveTrip = ({ itinerary, author }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { save, isSaving } = useSaveTrip(itinerary.id);
  const [hasDraft] = useState(() => Boolean(readCopiedTrip(itinerary.id)));

  const copy = () => {
    const copiedTrip = draftOfTrip(itinerary, author?.username);
    saveCopiedTrip(itinerary.id, copiedTrip);
    navigate(copiedTripPath(itinerary.id), { state: { copiedTrip } });
  };

  if (hasDraft) {
    return (
      <div className="itinerary__main-action">
        <Link to={copiedTripPath(itinerary.id)} className="btn btn--primary">
          <IoBookmark aria-hidden="true" /> {t("tripDraft.continue")}
        </Link>
      </div>
    );
  }

  if (itinerary.savedTripId) {
    return (
      <div className="itinerary__main-action">
        <Link to={`/itinerary/${itinerary.savedTripId}`} className="btn btn--primary">
          <IoBookmark aria-hidden="true" /> {t("itinerary.openSavedTrip")}
        </Link>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="itinerary__main-action">
        <button type="button" className="btn btn--primary" onClick={copy}>
          <IoBookmarkOutline aria-hidden="true" /> {t("tripDraft.copy")}
        </button>
        <p className="itinerary__save-note">{t("guest.saveNote")}</p>
      </div>
    );
  }

  return (
    <div className="itinerary__main-action">
      <button type="button" className="btn btn--primary" onClick={save} disabled={isSaving}>
        <IoBookmarkOutline aria-hidden="true" /> {t(isSaving ? "common.saving" : "itinerary.saveToMyTrips")}
      </button>
    </div>
  );
};

export default SaveTrip;
