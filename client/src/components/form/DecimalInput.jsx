import { useState } from "react";
import { parseDecimalInput } from "@tobeatraveller/shared";

const textOf = (value) => (value == null ? "" : String(value));

// An amount kept as a number (null when empty), written with a comma or a point: a number field of
// the browser drops the one its language does not use, and "42,50" became 4250.
const DecimalInput = ({ value, onChange, max = Infinity, ...inputProps }) => {
  const [text, setText] = useState(textOf(value));
  const [lastValue, setLastValue] = useState(value);

  if (value !== lastValue) {
    setLastValue(value);
    if (parseDecimalInput(text) !== value) setText(textOf(value));
  }

  const write = (written) => {
    const amount = parseDecimalInput(written);
    if (Number.isNaN(amount) || amount < 0) return;
    setText(amount > max ? textOf(max) : written);
    onChange(amount === null ? null : Math.min(max, amount));
  };

  return <input type="text" inputMode="decimal" autoComplete="off" value={text} onChange={(event) => write(event.target.value)} {...inputProps} />;
};

export default DecimalInput;
