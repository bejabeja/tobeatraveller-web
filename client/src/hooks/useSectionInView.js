import { useEffect, useState } from "react";

// The band of the window, a bit under its top, where what is being read is.
const READING_BAND = "-25% 0px -70% 0px";

// Which of these elements is being read, by its id, as the page scrolls.
export const useSectionInView = (ids) => {
  const [currentId, setCurrentId] = useState(ids[0]);
  const idList = ids.join(" ");

  useEffect(() => {
    if (!idList || typeof window.IntersectionObserver === "undefined") return undefined;
    const observer = new window.IntersectionObserver((entries) => {
      const entered = entries.find(({ isIntersecting }) => isIntersecting);
      if (entered) setCurrentId(entered.target.id);
    }, { rootMargin: READING_BAND });
    idList.split(" ").forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [idList]);

  return currentId;
};
