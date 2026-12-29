import toast from "react-hot-toast";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { userFacingError } from "@tobeatraveller/shared";
import { setItineraryVisibility } from "../services/itinerary";
import { selectAuthUser } from "../store/auth/authSelectors";
import { setUserInfo, setUserInfoItineraries } from "../store/user/userInfoActions";

// Who can see a trip of one's own, changed in one tap, without its whole form.
export const useTripVisibility = (itineraryId, onChanged) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const authUser = useSelector(selectAuthUser);
  const [isChanging, setIsChanging] = useState(false);

  const setPublic = async (isPublic) => {
    setIsChanging(true);
    try {
      await setItineraryVisibility(itineraryId, isPublic);
      onChanged(isPublic);
      // The profile keeps its own list of the person's trips, as creating or editing one does.
      if (authUser?.id) dispatch(setUserInfo(authUser.id));
      dispatch(setUserInfoItineraries());
    } catch (error) {
      toast.error(userFacingError(t, error, t(isPublic ? "itinerary.publishFailed" : "itinerary.makePrivateFailed")));
    } finally {
      setIsChanging(false);
    }
  };

  return { setPublic, isChanging };
};
