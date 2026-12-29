import { useId } from "react";
import { IoChevronForward } from "react-icons/io5";

// Settings of the same kind: their name, and one row for each in a single box.
export const SettingsGroup = ({ title, children }) => {
  const titleId = useId();
  return (
    <section className="settings__group" aria-labelledby={title ? titleId : undefined}>
      {title && <h2 id={titleId} className="settings__group-title">{title}</h2>}
      <div className="settings__rows">{children}</div>
    </section>
  );
};

const RowText = ({ label, hint }) => (
  <span className="settings__row-text">
    <span className="settings__row-label">{label}</span>
    {hint && <span className="settings__row-hint">{hint}</span>}
  </span>
);

// A setting that opens or does something. `as` makes it a link.
export const SettingsActionRow = ({ as: Component = "button", label, hint, danger = false, ...props }) => (
  <Component
    {...(Component === "button" ? { type: "button" } : {})}
    className={`settings__row settings__row--action${danger ? " settings__row--danger" : ""}`}
    {...props}
  >
    <RowText label={label} hint={hint} />
    <IoChevronForward className="settings__row-chevron" aria-hidden="true" />
  </Component>
);

// A setting with its value or its control on the right.
export const SettingsRow = ({ as: Component = "div", label, hint, children }) => (
  <Component className="settings__row">
    <RowText label={label} hint={hint} />
    {children}
  </Component>
);
