import "./ToolGroup.scss";

// Part of a tool's list under a small title: a month, a category. `detail` goes at the other
// end of the title: how many are done, how much was spent.
const ToolGroup = ({ title, detail, children }) => (
  <section className="tool-group">
    <div className="tool-group__header">
      <h2 className="tool-group__title">{title}</h2>
      {detail != null && <span className="tool-group__detail">{detail}</span>}
    </div>
    {children}
  </section>
);

export default ToolGroup;
