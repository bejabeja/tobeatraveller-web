import "./SectionHeader.scss";

// The heading of every section of a page. `children` is its one action, on the right:
// a link with the `section-header__link` class or a button.
const SectionHeader = ({ title, titleId, subtitle, children }) => (
  <div className="section-header">
    <div className="section-header__text">
      <h2 id={titleId} className="section-header__title">{title}</h2>
      {subtitle && <p className="section-header__subtitle">{subtitle}</p>}
    </div>
    {children}
  </div>
);

export default SectionHeader;
