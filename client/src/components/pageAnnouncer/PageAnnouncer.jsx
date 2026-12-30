import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

// The title changes more than once on the way (the last page's goes, then this one's comes).
const TITLE_SETTLES_MS = 500;

// The browser reads the title of a page it loads, but not of one the app changes to by itself.
const PageAnnouncer = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  // Until a page knows its own title it keeps that of the home page, which is not where the person is.
  const missingTitle = pathname === "/" ? null : t("pageMeta.title");
  const firstPathnameRef = useRef(pathname);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (firstPathnameRef.current === pathname) return undefined;
    firstPathnameRef.current = null;

    // Emptied so that a page with the same title as the last one is said too.
    setTitle("");
    let timeout;
    const announceOnceSettled = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        if (document.title !== missingTitle) setTitle(document.title);
      }, TITLE_SETTLES_MS);
    };
    announceOnceSettled();
    // A trip or a profile is only named once it has loaded.
    const observer = new MutationObserver(announceOnceSettled);
    observer.observe(document.querySelector("title") ?? document.head, { childList: true, characterData: true, subtree: true });

    return () => {
      clearTimeout(timeout);
      observer.disconnect();
    };
  }, [pathname, missingTitle]);

  return <p className="visually-hidden" role="status">{title}</p>;
};

export default PageAnnouncer;
