import { useEffect, useState } from "react";

const appBarHeight = () => parseFloat(getComputedStyle(document.body).getPropertyValue("--app-bar-height")) || 0;

// Whether an element has gone up behind the bar at the top of the window, and not whether it is
// still below, waiting to be reached. The ref is a callback, as the element may come with the data.
export const useIsScrolledPast = () => {
  const [element, setElement] = useState(null);
  const [isPast, setIsPast] = useState(false);

  useEffect(() => {
    if (!element || typeof window.IntersectionObserver === "undefined") return undefined;
    const observer = new window.IntersectionObserver((entries) => {
      const { isIntersecting, boundingClientRect } = entries.at(-1);
      setIsPast(!isIntersecting && boundingClientRect.top < window.innerHeight / 2);
    }, { rootMargin: `-${appBarHeight()}px 0px 0px 0px` });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, isPast];
};
