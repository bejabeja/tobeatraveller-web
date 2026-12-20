import toast from "react-hot-toast";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { userFacingError } from "@tobeatraveller/shared";
import { setItineraryVisibility } from "../services/itinerary";
import { selectAuthUser } from "../store/auth/authSelectors";
import { setUserInfo, setUserInfoItineraries } from "../store/user/userInfoActions";

// The "Publish" button of a trip just saved as private: one tap, without the whole form again.
export const usePublishTrip = (itineraryId, onPublished) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const authUser = useSelector(selectAuthUser);
  const [isPublishing, setIsPublishing] = useState(false);

  const publish = async () => {
    setIsPublishing(true);
    try {
      await setItineraryVisibility(itineraryId, true);
      onPublished();
      // The profile keeps its own list of the person's trips, as creating or editing one does.
      if (authUser?.id) dispatch(setUserInfo(authUser.id));
      dispatch(setUserInfoItineraries());
    } catch (error) {
      toast.error(userFacingError(t, error, t("itinerary.publishFailed")));
    } finally {
      setIsPublishing(false);
    }
  };

  return { publish, isPublishing };
};
