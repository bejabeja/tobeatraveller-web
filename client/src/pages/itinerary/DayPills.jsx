import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSectionInView } from "../../hooks/useSectionInView";

// The days of a trip in a row that stays on top while they are read, to go from one to another.
const DayPills = ({ days, sectionId }) => {
  const { t } = useTranslation();
  const rowRef = useRef(null);
  const currentId = useSectionInView(days.map(sectionId));

  // The day being read is kept in sight in a row longer than the screen.
  useEffect(() => {
    const row = rowRef.current;
    const pill = row.querySelector("[aria-current]");
    if (pill) row.scrollTo?.({ left: pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2, behavior: "smooth" });
  }, [currentId]);

  return (
    <nav ref={rowRef} className="day-pills" aria-label={t("itinerary.goToDay")}>
      {days.map((day) => {
        const id = sectionId(day);
        const isCurrent = id === currentId;
        return (
          <button
            key={day}
            type="button"
            className={`day-pills__pill${isCurrent ? " day-pills__pill--current" : ""}`}
            aria-current={isCurrent ? "true" : undefined}
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            {t("itinerary.dayHeader", { n: day })}
          </button>
        );
      })}
    </nav>
  );
};

export default DayPills;
