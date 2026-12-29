import { IoAlertCircleOutline, IoCheckmarkOutline, IoCloudOfflineOutline } from "react-icons/io5";
import "./Notice.scss";

const ICONS = {
  error: IoAlertCircleOutline,
  done: IoCheckmarkOutline,
  warning: IoAlertCircleOutline,
  offline: IoCloudOfflineOutline,
};

// Something to know that stays in the page, in the colours of its kind: what went wrong, what
// is done (or just how things are), what to check, and being without a connection.
const Notice = ({ kind, Icon = ICONS[kind], className = "", children }) => (
  <div className={`notice notice--${kind} ${className}`.trim()} role={kind === "error" ? "alert" : "status"}>
    <Icon className="notice__icon" aria-hidden="true" />
    <div className="notice__content">{children}</div>
  </div>
);

export default Notice;
