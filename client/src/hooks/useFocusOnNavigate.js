import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// A link pressed goes away with its page, and the focus is lost with it: screen readers and the
// keyboard start again from the content of the new one. A page that puts it somewhere of its own
// (a search field) keeps it there.
export const useFocusOnNavigate = (mainRef) => {
  const { pathname } = useLocation();
  const lastPathnameRef = useRef(pathname);

  useEffect(() => {
    if (lastPathnameRef.current === pathname) return;
    lastPathnameRef.current = pathname;
    const main = mainRef.current;
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [pathname, mainRef]);
};
