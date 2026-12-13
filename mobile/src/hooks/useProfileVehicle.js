import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { getVehicle, isNetworkError, saveVehicleProfile, selectAuthUser, vehicleProfileWithType } from '@tobeatraveller/shared';
import { cacheGet, cacheSet, vehicleCacheKey } from '../utils/offlineCache';

// The person's "Mi furgo" profile, for a new trip: the kind of van to start from (null without one),
// and a way to save the kind chosen on the trip into the profile when it has none yet.
export const useProfileVehicle = () => {
  const userId = useSelector(selectAuthUser)?.id;
  const [vehicle, setVehicle] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const data = await getVehicle();
        cacheSet(vehicleCacheKey(userId), data);
        return data;
      } catch (err) {
        // Any other failure leaves the profile unknown, so nothing offers to overwrite it.
        if (!isNetworkError(err)) throw err;
        const kept = await cacheGet(vehicleCacheKey(userId));
        if (!kept) throw err;
        return kept;
      }
    };
    load()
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
    const kept = await cacheGet(vehicleCacheKey(userId));
    if (kept) cacheSet(vehicleCacheKey(userId), { ...kept, vehicle: saved });
  }, [vehicle, userId]);

  return {
    vehicleType: vehicle?.vehicleType ?? null,
    // Only once the profile is known to have no kind: offering it before could overwrite one.
    canSaveToProfile: loaded && !vehicle?.vehicleType,
    saveToProfile,
  };
};
