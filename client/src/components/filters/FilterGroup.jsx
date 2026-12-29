import { useId } from "react";
import "./FilterPill.scss";

const FilterGroup = ({ label, children }) => {
  const labelId = useId();

  return (
    <div className="filter-group" role="group" aria-labelledby={labelId}>
      <h3 id={labelId} className="filter-group__label">{label}</h3>
      <div className="filter-group__options">{children}</div>
    </div>
  );
};

export default FilterGroup;
