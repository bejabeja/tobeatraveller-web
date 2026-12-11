import "./UndoToast.scss";

const UndoToast = ({ message, undoLabel, onUndo }) => (
  <div className="undo-toast">
    <span>{message}</span>
    <button type="button" className="undo-toast__button" onClick={onUndo}>
      {undoLabel}
    </button>
  </div>
);

export default UndoToast;
