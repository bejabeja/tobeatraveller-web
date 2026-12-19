import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// The router keeps the window where the last page left it, so a new page opened partway
// down, its start under the top bar. Going back is left to the browser, which returns to
// where the person was; a change of filters only (same path) keeps its place too.
// A layout effect, so it runs before any page's own effects: one that scrolls to a part of
// itself (e.g. /subscription#subscription-plans) does so after this, not undone by it.
export const useScrollToTopOnNavigate = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (navigationType === "POP") return;
    window.scrollTo(0, 0);
    // Only a new path is a new page: the navigation type is read for it, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
};
