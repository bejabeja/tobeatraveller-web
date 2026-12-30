import { useState } from "react";
import { formatNumber, parseDecimalInput, parseGroupedInput } from "@tobeatraveller/shared";

const PLAIN_NUMBER = { useGrouping: false, maximumFractionDigits: 20 };
const textIn = (language) => (value) => {
  if (value == null) return "";
  return language ? formatNumber(value, language, PLAIN_NUMBER) : String(value);
};

// An amount kept as a number (null when empty), written with a comma or a point: a number field of
// the browser drops the one its language does not use, and "42,50" became 4250.
// With `language`, the amount it starts with is written as it is there: "1,55" in Spanish.
// `grouped`: "1.200" is a thousand two hundred, not one and a bit.
const DecimalInput = ({ value, onChange, max = Infinity, language, grouped = false, ...inputProps }) => {
  const parse = grouped ? parseGroupedInput : parseDecimalInput;
  const textOf = textIn(language);
  const [text, setText] = useState(textOf(value));
  const [lastValue, setLastValue] = useState(value);

  if (value !== lastValue) {
    setLastValue(value);
    if (parse(text) !== value) setText(textOf(value));
  }

  const write = (written) => {
    const amount = parse(written);
    if (Number.isNaN(amount) || amount < 0) return;
    setText(amount > max ? textOf(max) : written);
    onChange(amount === null ? null : Math.min(max, amount));
  };

  return <input type="text" inputMode="decimal" autoComplete="off" value={text} onChange={(event) => write(event.target.value)} {...inputProps} />;
};

export default DecimalInput;
