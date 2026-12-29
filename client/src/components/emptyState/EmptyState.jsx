import "./EmptyState.scss";

// Nothing to show here, yet or for what was asked: what it is and the way on, as `children`.
const EmptyState = ({ Icon, title, text, children, ...props }) => (
  <div className="empty-state" {...props}>
    {Icon && <span className="empty-state__icon" aria-hidden="true"><Icon /></span>}
    {title && <h2 className="empty-state__title">{title}</h2>}
    {text && <p className="empty-state__text">{text}</p>}
    {children && <div className="empty-state__actions">{children}</div>}
  </div>
);

export default EmptyState;
