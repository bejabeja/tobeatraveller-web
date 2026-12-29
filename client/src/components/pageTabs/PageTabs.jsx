import "./PageTabs.scss";

// The parts of one page, of which one is shown.
const PageTabs = ({ tabs, value, onChange, children }) => (
  <div className="page-tabs">
    {tabs.map((tab) => (
      <button
        key={tab.value}
        type="button"
        className={`page-tabs__tab${tab.value === value ? " page-tabs__tab--active" : ""}`}
        aria-pressed={tab.value === value}
        onClick={() => onChange(tab.value)}
      >
        {tab.label}
      </button>
    ))}
    {children && <div className="page-tabs__end">{children}</div>}
  </div>
);

export default PageTabs;
