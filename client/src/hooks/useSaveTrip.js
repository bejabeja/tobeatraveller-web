import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { cloneItinerary } from "../services/itinerary";
import { selectIsAuthenticated } from "../store/auth/authSelectors";
import { setUserInfoItineraries } from "../store/user/userInfoActions";
import { trackEvent } from "../utils/analytics";
import { ANALYTICS_EVENTS } from "../utils/analyticsEvents";
import { forgetTripToSave, rememberTripToSave, takeTripToSave } from "../utils/pendingTripSave";

// Keeping someone else's trip makes it one of their own, private and free to change, and opens it.
// Without an account it asks for one first, and saves the trip once they are back with it.
export const useSaveTrip = (tripId) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [isSaving, setIsSaving] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const saveAsOwn = async () => {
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

  useEffect(() => {
    if (isAuthenticated && takeTripToSave(tripId)) saveAsOwn();
    // Only on arriving with an account: saveAsOwn is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, tripId]);

  const save = () => {
    if (isAuthenticated) {
      saveAsOwn();
      return;
    }
    rememberTripToSave(tripId);
    setIsJoining(true);
  };
  const stopJoining = () => {
    forgetTripToSave();
    setIsJoining(false);
  };

  return { save, isSaving, isJoining, stopJoining };
};
