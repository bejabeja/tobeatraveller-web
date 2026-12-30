import { useTranslation } from "react-i18next";

// The first thing the keyboard finds, and only seen then: past the menu, to the content.
const SkipLink = ({ targetRef }) => {
  const { t } = useTranslation();
  // Scrolling by itself, the browser left the start of the content under the top bar.
  const skip = () => {
    window.scrollTo(0, 0);
    targetRef.current?.focus({ preventScroll: true });
  };

  return (
    <button type="button" className="btn btn--secondary skip-link" onClick={skip}>
      {t("common.skipToContent")}
    </button>
  );
};

export default SkipLink;
