import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IoTimeOutline } from "react-icons/io5";
import { formatCalendarDay, locationLine } from "@tobeatraveller/shared";

const SHORT_DAY = { day: "numeric", month: "short" };
const LONG_DAY = { weekday: "long", day: "numeric", month: "long" };

// Every entry reads the same: the place and the day, the sentence, whether they would go back.
// The whole card opens it; what else was written unfolds in place.
const LifeDiaryEntry = ({ entry, onEdit }) => {
  const { t, i18n } = useTranslation();
  const d = (key) => t(`lifeDiary.${key}`);
  const [expanded, setExpanded] = useState(false);
  const place = entry.location?.name ? locationLine(entry.location) : null;
  const hasMore = entry.lessonLearned || entry.memories || entry.peopleMet;

  return (
    <article className="life-diary__entry">
      <div className="life-diary__entry-top">
        <button type="button" className="life-diary__entry-open" onClick={() => onEdit(entry)}>
          {place ?? formatCalendarDay(entry.entryDate, i18n.language, LONG_DAY)}
        </button>
        {place && <span className="life-diary__entry-date">{formatCalendarDay(entry.entryDate, i18n.language, SHORT_DAY)}</span>}
      </div>

      {entry.images?.length > 0 && (
        <div className="life-diary__entry-photos">
          {entry.images.map((image) => <img key={image.id} src={image.photoUrl} alt="" className="life-diary__entry-photo" />)}
        </div>
      )}

      {entry.bestMoment && <p className="life-diary__entry-moment"><q>{entry.bestMoment}</q></p>}

      {expanded && (
        <div className="life-diary__entry-details">
          {entry.lessonLearned && <p><strong>{d("lessonLearnedLabel")}:</strong> {entry.lessonLearned}</p>}
          {entry.memories && <p className="life-diary__entry-memories">{entry.memories}</p>}
          {entry.peopleMet && <p><strong>{d("peopleMetLabel")}:</strong> {entry.peopleMet}</p>}
        </div>
      )}

      {typeof entry.wouldReturn === "boolean" && (
        <span className={`life-diary__badge${entry.wouldReturn ? "" : " life-diary__badge--no"}`}>
          {d(entry.wouldReturn ? "wouldReturnBadge" : "wouldNotReturnBadge")}
        </span>
      )}

      {entry._pending && (
        <span className={`life-diary__entry-pending${entry._syncFailed ? " life-diary__entry-pending--failed" : ""}`}>
          <IoTimeOutline aria-hidden="true" /> {t(entry._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
        </span>
      )}

      {hasMore && (
        <button type="button" className="btn btn--link life-diary__read-more" onClick={() => setExpanded((isOpen) => !isOpen)} aria-expanded={expanded}>
          {expanded ? t("common.close") : d("readMore")}
        </button>
      )}
    </article>
  );
};

export default LifeDiaryEntry;
