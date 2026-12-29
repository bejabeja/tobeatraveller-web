import { useTranslation } from "react-i18next";
import Sheet from "../sheet/Sheet";
import "./Modal.scss";

const Modal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  children,
  confirmText,
  cancelText,
  hideCancel = false,
  type = "confirm",
  loading = false,
  loadingText = "…",
  confirmDisabled = false,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  const resolvedConfirm = confirmText || t("common.confirm");
  const resolvedCancel  = cancelText  || t("common.cancel");

  // In the body, not where it is used: some pages open it from inside another form, and a form
  // cannot be inside a form. An action in flight must not be cut off by a stray click or Escape.
  const close = () => { if (!loading) onClose(); };

  return (
    <Sheet
      as="form"
      title={title}
      onClose={close}
      dismissible={!loading}
      onSubmit={(e) => {
        e.preventDefault();
        // React sends events up through a portal to the components around it: the form this
        // is used inside of must not take the confirmation for its own submit.
        e.stopPropagation();
        if (!loading && !confirmDisabled) onConfirm();
      }}
      footer={(
        <>
          {!hideCancel && (
            <button type="button" className="btn btn--secondary sheet__cancel modal__btn-cancel" onClick={onClose} disabled={loading}>
              {resolvedCancel}
            </button>
          )}
          <button
            type="submit"
            className={`btn ${type === "danger" ? "btn--danger" : "btn--primary"} modal__btn-confirm`}
            disabled={loading || confirmDisabled}
          >
            {loading ? loadingText : resolvedConfirm}
          </button>
        </>
      )}
    >
      {description && <p className="modal__description">{description}</p>}
      {children}
    </Sheet>
  );
};

export default Modal;
