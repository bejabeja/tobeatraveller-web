import { useEffect, useState } from "react";

const TYPING_PAUSE_MS = 300;

// What is being typed shows at once; whoever listens hears of it when the typing pauses. A value
// changed elsewhere (cleared, say) replaces what was typed. `onPause` must be stable.
export const useTypedValue = (value, onPause) => {
  const [typed, setTyped] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const [reported, setReported] = useState(value);

  if (value !== lastValue) {
    setLastValue(value);
    setReported(value);
    // Their own text coming back a moment later: they may have typed more since.
    if (value !== reported) setTyped(value);
  }

  useEffect(() => {
    if (typed === value) return undefined;
    const timeout = setTimeout(() => {
      setReported(typed);
      onPause(typed);
    }, TYPING_PAUSE_MS);
    return () => clearTimeout(timeout);
  }, [typed, value, onPause]);

  return [typed, setTyped];
};
