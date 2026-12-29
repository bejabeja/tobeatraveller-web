import { useEffect, useState } from "react";

// How far down the window the line is that a section is read from.
const READING_LINE = 0.3;
const READING_BAND = `0px 0px -${(1 - READING_LINE) * 100}% 0px`;

// Which of these elements is being read, by its id, as the page scrolls: the last one to have
// reached the line, or the first while none has.
export const useSectionInView = (ids) => {
  const [currentId, setCurrentId] = useState(ids[0]);
  const idList = ids.join(" ");

  useEffect(() => {
    if (!idList || typeof window.IntersectionObserver === "undefined") return undefined;
    const elements = idList.split(" ").map((id) => document.getElementById(id)).filter(Boolean);
    const observer = new window.IntersectionObserver(() => {
      const line = window.innerHeight * READING_LINE;
      const read = elements.findLast((element) => element.getBoundingClientRect().top <= line);
      setCurrentId((read ?? elements[0]).id);
    }, { rootMargin: READING_BAND });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [idList]);

  return currentId;
};
