import { useId } from "react";
import { IoCloseOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import Dialog from "../dialog/Dialog";
import "./Sheet.scss";

// What opens over a page for a short task: it rises from the bottom on a phone, with its button
// always in sight, and is a window in the middle everywhere else.
const Sheet = ({ title, onClose, footer, className = "", children, ...dialogProps }) => {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <Dialog portal onClose={onClose} labelledBy={titleId} backdropClassName="sheet__backdrop" className={`sheet ${className}`.trim()} {...dialogProps}>
      <div className="sheet__handle" aria-hidden="true" />
      <div className="sheet__header">
        <h2 id={titleId} className="sheet__title">{title}</h2>
        <button type="button" className="sheet__close" onClick={onClose} aria-label={t("common.close")}>
          <IoCloseOutline aria-hidden="true" />
        </button>
      </div>
      <div className="sheet__body">{children}</div>
      {footer && <div className="sheet__footer">{footer}</div>}
    </Dialog>
  );
};

export default Sheet;
