import "./PackingProgress.scss";

// How much of a list is ticked. The bar shows at zero too: it says there is something to tick.
const PackingProgress = ({ checked, total }) => (
  <span className="packing-progress" aria-hidden="true">
    <span style={{ width: `${total > 0 ? (checked / total) * 100 : 0}%` }} />
  </span>
);

export default PackingProgress;
