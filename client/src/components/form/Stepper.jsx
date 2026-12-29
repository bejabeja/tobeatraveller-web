import { IoAddOutline, IoRemoveOutline } from "react-icons/io5";
import "./InputForm.scss";

// A small number changed one by one, in a box like the fields around it.
const Stepper = ({ value, onChange, min = 1, max, fewerLabel, moreLabel }) => (
  <div className="stepper">
    <button type="button" className="stepper__btn" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={fewerLabel}>
      <IoRemoveOutline aria-hidden="true" />
    </button>
    <output className="stepper__value">{value}</output>
    <button type="button" className="stepper__btn" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={moreLabel}>
      <IoAddOutline aria-hidden="true" />
    </button>
  </div>
);

export default Stepper;
