import { useTranslation } from "react-i18next";
import { IoChevronDown } from "react-icons/io5";
import "./DetailsToggle.scss";

// Opens and closes the fields of a form that most people leave empty.
const DetailsToggle = ({ isOpen, onToggle }) => {
  const { t } = useTranslation();

  return (
    <button type="button" className="btn btn--link details-toggle" onClick={onToggle} aria-expanded={isOpen}>
      {t(isOpen ? "vanLog.lessDetails" : "vanLog.moreDetails")}
      <IoChevronDown className={`details-toggle__icon${isOpen ? " details-toggle__icon--open" : ""}`} aria-hidden="true" />
    </button>
  );
};

export default DetailsToggle;
