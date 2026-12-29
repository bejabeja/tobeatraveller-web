import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { loadKeepingCopy } from "../offline/keptCopy";
import { getVanLevels } from "../services/vanLevels";
import { getVehicle } from "../services/vehicle";
import { selectAuthUser } from "../store/auth/authSelectors";
import { vanLevelsCacheKey, vehicleCacheKey } from "../utils/offlineCache";

// The van itself and how full its tank is, for the Home. Undefined while they arrive and null
// when they can't be known, each on its own.
export const useVanStatus = () => {
  const userId = useSelector(selectAuthUser)?.id;
  const [vehicleData, setVehicleData] = useState(undefined);
  const [levels, setLevels] = useState(undefined);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    const load = (cacheKey, request, setLoaded) => loadKeepingCopy(cacheKey, request)
      .then((loaded) => { if (!cancelled) setLoaded(loaded); })
      .catch(() => { if (!cancelled) setLoaded(null); });
    load(vehicleCacheKey(userId), getVehicle, setVehicleData);
    load(vanLevelsCacheKey(userId), getVanLevels, setLevels);
    return () => { cancelled = true; };
  }, [userId]);

  return { vehicleData, levels };
};
