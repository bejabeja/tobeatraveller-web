// The route of the logo inside its disc, in the colours of where it goes: the disc in the text
// colour, the route in `--brand-mark-route` (cream when nothing says otherwise).
const BrandMark = ({ className }) => (
  <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
    <circle cx="100" cy="100" r="100" fill="currentColor" />
    <g style={{ fill: "var(--brand-mark-route, var(--page-color))", stroke: "none" }}>
      <circle cx="92" cy="133.9" r="7.5" />
      <circle cx="111.8" cy="123.1" r="7.5" />
      <circle cx="103.6" cy="104.8" r="7.5" />
      <circle cx="83.8" cy="94.3" r="7.5" />
      <circle cx="95.5" cy="76.9" r="7.5" />
      <circle cx="58" cy="140" r="17" />
    </g>
    <circle cx="138" cy="62" r="21" fill="none" strokeWidth="13" style={{ stroke: "var(--brand-mark-route, var(--page-color))" }} />
  </svg>
);

export default BrandMark;
