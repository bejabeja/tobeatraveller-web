import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { countMaintenanceDue } from "@tobeatraveller/shared";
import { loadKeepingCopy } from "../../offline/keptCopy";
import { getVehicle } from "../../services/vehicle";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { vehicleCacheKey } from "../../utils/offlineCache";

// On the home page only when something on the van is near or past due: nothing to say otherwise.
const MaintenanceDueNotice = () => {
  const { t } = useTranslation();
  const userId = useSelector(selectAuthUser)?.id;
  const [dueCount, setDueCount] = useState(0);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    loadKeepingCopy(vehicleCacheKey(userId), getVehicle)
      .then((vehicle) => { if (!cancelled) setDueCount(countMaintenanceDue(vehicle.reminders)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);

  if (dueCount === 0) return null;
  return (
    <Link to="/vehicle" className="van-today__maintenance">
      🔧 {t("vehicle.dueSummary", { count: dueCount })}
    </Link>
  );
};

export default MaintenanceDueNotice;
