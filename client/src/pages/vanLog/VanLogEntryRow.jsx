import { formatAmount, formatCalendarDay, placeName, countryShown } from "@tobeatraveller/shared";
import { useTranslation } from "react-i18next";
import { IoTimeOutline } from "react-icons/io5";
import { getExpenseIcon } from "../../assets/icons";
import { SHORT_DAY } from "./vanLogDates";

const VanLogEntryRow = ({ entry, onEdit, categoryLabel, language }) => {
  const { t } = useTranslation();
  const CategoryIcon = getExpenseIcon(entry.category);
  const details = [
    entry.title ? categoryLabel(entry.category) : null,
    entry.entryDate ? formatCalendarDay(entry.entryDate, language, SHORT_DAY) : null,
    placeName(entry.location) || countryShown(entry.location?.country),
  ].filter(Boolean).join(" · ");

  return (
    <button type="button" className="van-log__entry" onClick={() => onEdit(entry)}>
      <span className="van-log__entry-icon" aria-hidden="true">
        <CategoryIcon />
      </span>
      <span className="van-log__entry-body">
        <span className="van-log__entry-title">{entry.title || categoryLabel(entry.category)}</span>
        <span className="van-log__entry-details">{details}</span>
        {entry.notes && <span className="van-log__entry-notes">{entry.notes}</span>}
        {entry._pending && (
          <span className={`van-log__entry-pending${entry._syncFailed ? " van-log__entry-pending--failed" : ""}`}>
            <IoTimeOutline aria-hidden="true" /> {t(entry._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
          </span>
        )}
      </span>
      {entry.amount != null && (
        <strong className="van-log__entry-amount">{formatAmount(entry.amount, entry.currency, language)}</strong>
      )}
    </button>
  );
};

export default VanLogEntryRow;
