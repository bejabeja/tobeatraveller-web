import { useSelector } from "react-redux";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import "../../components/toolPage/ToolPage.scss";
import "./OpenTool.scss";

// A tool anyone can use without an account: what it does and, beside it on a computer or always
// at hand at the bottom of a phone, the way to keep it (`save`). `more`: where else to go from it.
const OpenTool = ({ kicker, title, side, save, more, children }) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <section className={`open-tool section__container${isAuthenticated ? "" : " open-tool--visitor"}`}>
      <div className="tool-columns">
        <div className="tool-columns__main">
          <header className="open-tool__header">
            {!isAuthenticated && <p className="open-tool__kicker">{kicker}</p>}
            <h1 className="open-tool__title">{title}</h1>
          </header>
          {children}
        </div>
        <div className="tool-columns__side open-tool__side">
          {side}
          <div className={`open-tool__save${side ? "" : " open-tool__save--card"}`}>{save}</div>
        </div>
        <div className="open-tool__more">{more}</div>
      </div>
    </section>
  );
};

export default OpenTool;
