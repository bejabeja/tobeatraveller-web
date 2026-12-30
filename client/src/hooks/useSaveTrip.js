import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { cloneItinerary } from "../services/itinerary";
import { setUserInfoItineraries } from "../store/user/userInfoActions";
import { trackEvent } from "../utils/analytics";
import { ANALYTICS_EVENTS } from "../utils/analyticsEvents";

// Keeping someone else's trip makes it one of their own, private and free to change, and opens it.
export const useSaveTrip = (tripId) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    try {
      const copy = await cloneItinerary(tripId);
      trackEvent(ANALYTICS_EVENTS.TRIP_CLONED);
      dispatch(setUserInfoItineraries());
      toast.success(t("itinerary.savedToMyTrips"));
      navigate(`/itinerary/${copy.id}`);
    } catch {
      toast.error(t("itinerary.saveToMyTripsFailed"));
      setIsSaving(false);
    }
  };

  return { save, isSaving };
};
