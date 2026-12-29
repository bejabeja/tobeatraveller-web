import "./FilterPill.scss";

const FilterPill = ({ isOn, onClick, children }) => (
  <button type="button" className={`filter-chip${isOn ? " filter-chip--active" : ""}`} onClick={onClick} aria-pressed={isOn}>
    {children}
  </button>
);

export default FilterPill;
