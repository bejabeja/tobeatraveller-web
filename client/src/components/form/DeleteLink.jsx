import { IoTrashOutline } from "react-icons/io5";
import "./DeleteLink.scss";

// Deletes what a form is editing: at its end, away from the button that saves.
const DeleteLink = ({ onClick, children }) => (
  <button type="button" className="delete-link" onClick={onClick}>
    <IoTrashOutline aria-hidden="true" /> {children}
  </button>
);

export default DeleteLink;
