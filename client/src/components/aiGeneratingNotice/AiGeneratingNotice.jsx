import "./AiGeneratingNotice.scss";

// What the wait while the AI plans a route is for: it lasts long enough that a
// changed button alone reads as stuck.
const AiGeneratingNotice = ({ children }) => (
  <div className="ai-generating-notice" role="status">
    <span className="ai-generating-notice__spinner" aria-hidden="true" />
    {children}
  </div>
);

export default AiGeneratingNotice;
