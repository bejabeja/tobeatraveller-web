import { useEffect, useState } from "react";
import { isLiveSubscription } from "@tobeatraveller/shared";
import { getMySubscription } from "../services/subscription";

// Whether the person pays for a subscription that is still running: null while it is being read.
// A failed read counts as none, the same as having nothing to manage.
export const useHasLiveSubscription = (shouldCheck) => {
  const [answer, setAnswer] = useState(null);

  useEffect(() => {
    if (!shouldCheck) return undefined;
    let cancelled = false;
    getMySubscription()
      .then((subscription) => { if (!cancelled) setAnswer(isLiveSubscription(subscription)); })
      .catch(() => { if (!cancelled) setAnswer(false); });
    return () => {
      cancelled = true;
      setAnswer(null);
    };
  }, [shouldCheck]);

  return shouldCheck ? answer : false;
};
