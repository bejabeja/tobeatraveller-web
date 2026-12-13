import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { vehicleProfileWithType } from "@tobeatraveller/shared";
import { loadKeepingCopy } from "../offline/keptCopy";
import { getVehicle, saveVehicleProfile } from "../services/vehicle";
import { selectAuthUser } from "../store/auth/authSelectors";
import { cacheGet, cacheSet, vehicleCacheKey } from "../utils/offlineCache";

// The person's "Mi furgo" profile, for a new trip: the kind of van to start from (null without one),
// and a way to save the kind chosen on the trip into the profile when it has none yet.
export const useProfileVehicle = () => {
  const userId = useSelector(selectAuthUser)?.id;
  const [vehicle, setVehicle] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    loadKeepingCopy(vehicleCacheKey(userId), getVehicle)
      .then((data) => {
        if (cancelled) return;
        setVehicle(data?.vehicle ?? null);
        setLoaded(true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);

  const saveToProfile = useCallback(async (vehicleType) => {
    const saved = await saveVehicleProfile(vehicleProfileWithType(vehicle, vehicleType));
    setVehicle(saved);
    const kept = cacheGet(vehicleCacheKey(userId));
    if (kept) cacheSet(vehicleCacheKey(userId), { ...kept, vehicle: saved });
  }, [vehicle, userId]);

  return {
    vehicleType: vehicle?.vehicleType ?? null,
    // Only once the profile is known to have no kind: offering it before could overwrite one.
    canSaveToProfile: loaded && !vehicle?.vehicleType,
    saveToProfile,
  };
};
