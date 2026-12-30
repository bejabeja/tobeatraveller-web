import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { isNotFoundError, tripSaveError } from "@tobeatraveller/shared";
import { cloneItinerary, createItinerary, getItineraryById, updateItinerary } from "../services/itinerary";
import { selectAuthUser } from "../store/auth/authSelectors";
import { setUserInfoItineraries } from "../store/user/userInfoActions";
import { trackEvent } from "../utils/analytics";
import { ANALYTICS_EVENTS } from "../utils/analyticsEvents";
import { countCopiedTripSaved } from "../utils/visitCount";

const asFormData = (body) => {
  const formData = new FormData();
  formData.append("itinerary", JSON.stringify(body));
  return formData;
};

const findRoute = async (tripId) => {
  try {
    return await getItineraryById(tripId);
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
};

// Takes a route changed without an account to the account of whoever has one now.
// `savedTripId` is the copy they already had of it, or the route itself when it turns out to be
// their own: theirs is only changed if they say so.
export const useUploadCopiedTrip = (tripId, { onUploaded }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const userId = useSelector(selectAuthUser)?.id;
  const [isSaving, setIsSaving] = useState(false);
  const [savedTripId, setSavedTripId] = useState(null);
  // Made by a try that failed halfway: the next one goes on with it.
  const madeCopy = useRef(null);

  const open = (id) => {
    onUploaded();
    countCopiedTripSaved();
    dispatch(setUserInfoItineraries());
    navigate(`/itinerary/${id}`, { replace: true });
  };

  const upload = async ({ body, isChanged, replacesSaved = false }) => {
    setIsSaving(true);
    try {
      if (!madeCopy.current) {
        const route = await findRoute(tripId);
        if (!route) {
          // Deleted or made private since: what they have here is all there is of it.
          const created = await createItinerary(asFormData(body));
          toast.success(t("itinerary.savedToMyTrips"));
          open(created.id);
          return;
        }
        const isOwnRoute = route.userId === userId;
        const ownTripId = isOwnRoute ? route.id : route.savedTripId;
        if (ownTripId && isChanged && !replacesSaved) {
          setSavedTripId(ownTripId);
          setIsSaving(false);
          return;
        }
        if (isOwnRoute) {
          madeCopy.current = route;
        } else {
          madeCopy.current = await cloneItinerary(tripId);
          if (!ownTripId) trackEvent(ANALYTICS_EVENTS.TRIP_CLONED);
        }
      }
      const { id, location } = madeCopy.current;
      // The place as the copy has it: in the draft it may be translated, and with another one the
      // API looks for another cover photo.
      // Who can see it is left out, and so stays as it was: theirs may be public.
      if (isChanged) await updateItinerary(id, asFormData({ ...body, location, isPublic: undefined }));
      toast.success(t("itinerary.savedToMyTrips"));
      open(id);
    } catch (error) {
      toast.error(tripSaveError(t, error, t("itinerary.saveToMyTripsFailed")));
      setIsSaving(false);
    }
  };

  return { upload, isSaving, savedTripId, forgetSavedTrip: () => setSavedTripId(null) };
};
