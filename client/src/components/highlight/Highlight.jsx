import { matchParts } from "../../utils/matchParts";

const Highlight = ({ text, query }) => {
  const [before, match, after] = matchParts(text, query);
  return <>{before}{match && <strong>{match}</strong>}{after}</>;
};

export default Highlight;
