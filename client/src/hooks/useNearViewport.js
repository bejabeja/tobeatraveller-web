import { useEffect, useState } from "react";

// About a screen ahead, so what waits for it is ready by the time it scrolls into view.
const NEAR_MARGIN = "800px 0px";

// Whether an element is close to being scrolled into view, to load something heavy (a map)
// only for whoever gets there. Once near it stays near. A browser that cannot tell loads it at once.
// The ref is a callback, so an element that appears after the first render is watched too.
export const useNearViewport = () => {
  const [element, setElement] = useState(null);
  const [isNear, setIsNear] = useState(() => typeof window.IntersectionObserver === "undefined");

  useEffect(() => {
    if (isNear || !element) return undefined;
    const observer = new window.IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setIsNear(true);
      observer.disconnect();
    }, { rootMargin: NEAR_MARGIN });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, isNear]);

  return [setElement, isNear];
};
