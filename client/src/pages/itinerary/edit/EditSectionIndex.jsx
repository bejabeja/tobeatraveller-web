import { useTranslation } from "react-i18next";
import "./EditSectionIndex.scss";

// Editing is one long form, not the steps of creating: a way to jump to a part of it,
// kept in sight while scrolling through a trip with many places.
const EditSectionIndex = ({ sections }) => {
  const { t } = useTranslation();

  const goTo = (id) => {
    const section = document.getElementById(id);
    if (!section) return;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    section.focus({ preventScroll: true });
  };

  return (
    <nav className="edit-section-index" aria-label={t("itinerary.editSections.label")}>
      {sections.map(({ id, labelKey }) => (
        <button key={id} type="button" className="edit-section-index__link" onClick={() => goTo(id)}>
          {t(`itinerary.editSections.${labelKey}`)}
        </button>
      ))}
    </nav>
  );
};

export default EditSectionIndex;
