import { useCallback, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { isNetworkError } from "@tobeatraveller/shared";
import { useProfileVehicle } from "./useProfileVehicle";

// The vehicle of a new trip: starts as a van; the van on the profile replaces that, unless the
// person (or a draft, which calls `keepVehicleType`) already chose.
export const useTripVehicle = ({ watch, setValue }) => {
  const { t } = useTranslation();
  const { vehicleType: profileVehicleType, canSaveToProfile, saveToProfile } = useProfileVehicle();
  // Not isDirty: picking again the van the form started with would look untouched. A restored draft counts as chosen.
  const vehicleTypeChosen = useRef(false);
  useEffect(() => {
    const subscription = watch((_, { name, type }) => {
      if (name === "vehicleType" && type === "change") vehicleTypeChosen.current = true;
    });
    return () => subscription.unsubscribe();
  }, [watch]);
  useEffect(() => {
    if (profileVehicleType && !vehicleTypeChosen.current) setValue("vehicleType", profileVehicleType);
  }, [profileVehicleType, setValue]);

  const save = async (vehicleType) => {
    try {
      await saveToProfile(vehicleType);
      toast.success(t("itineraryForm.vehicleSavedToProfile"));
    } catch (err) {
      toast.error(t(isNetworkError(err) ? "vehicle.needsConnection" : "vehicle.saveError"));
    }
  };

  const keepVehicleType = useCallback(() => { vehicleTypeChosen.current = true; }, []);

  return {
    vehicleTypeFromProfile: Boolean(profileVehicleType) && watch("vehicleType") === profileVehicleType,
    saveVehicleToProfile: canSaveToProfile ? save : undefined,
    keepVehicleType,
  };
};
