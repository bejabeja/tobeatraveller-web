import { useEffect, useState } from "react";

const TYPING_PAUSE_MS = 300;

// What is being typed shows at once; whoever listens hears of it when the typing pauses. A value
// changed elsewhere (cleared, say) replaces what was typed. `onPause` must be stable.
export const useTypedValue = (value, onPause) => {
  const [typed, setTyped] = useState(value);
  const [lastValue, setLastValue] = useState(value);

  if (value !== lastValue) {
    setLastValue(value);
    setTyped(value);
  }

  useEffect(() => {
    if (typed === value) return undefined;
    const timeout = setTimeout(() => onPause(typed), TYPING_PAUSE_MS);
    return () => clearTimeout(timeout);
  }, [typed, value, onPause]);

  return [typed, setTyped];
};
