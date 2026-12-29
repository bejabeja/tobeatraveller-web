import { formatNumber, MAINTENANCE_STATUSES, maintenanceTitle } from "@tobeatraveller/shared";
import { formatDaysFromNow } from "./daysFromNow";

const dueText = ({ daysLeft, kmLeft, dueKm }, t, language) => {
  // Due by km when that is all there is, or when the km have run out before the date.
  const isByKm = kmLeft != null && (daysLeft == null || (kmLeft <= 0 && daysLeft > 0));
  if (isByKm) return t(kmLeft > 0 ? "vanToday.kmLeft" : "vanToday.kmOver", { km: formatNumber(Math.abs(kmLeft), language) });
  if (daysLeft != null) return formatDaysFromNow(daysLeft, language);
  if (dueKm != null) return t("vehicle.dueKmAt", { km: formatNumber(dueKm, language) });
  return null;
};

export const describeReminder = (reminder, t, language) => ({
  title: maintenanceTitle(reminder, t),
  due: dueText(reminder, t, language),
  isUrgent: reminder.status !== MAINTENANCE_STATUSES.OK,
});
