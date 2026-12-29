import { IoLocationOutline } from "react-icons/io5";
import { LuDollarSign, LuNotebookText, LuShoppingCart } from "react-icons/lu";
import { VanIcon } from "../../assets/icons";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { QUICK_ADD_STATE } from "../../hooks/useQuickAdd";
import Sheet from "../sheet/Sheet";
import "./AddSheet.scss";

const THINGS_TO_ADD = [
  { key: "trip", to: "/create-itinerary", Icon: IoLocationOutline },
  { key: "expense", to: "/van-log", Icon: LuDollarSign },
  { key: "shopping", to: "/supplies", Icon: LuShoppingCart },
  { key: "diary", to: "/life-diary", Icon: LuNotebookText },
  { key: "reminder", to: "/vehicle", Icon: VanIcon },
];

// What the "+" of the bottom bar opens: each one goes straight to its form.
const AddSheet = ({ onClose }) => {
  const { t } = useTranslation();

  return (
    <Sheet title={t("addSheet.title")} onClose={onClose}>
      <ul className="add-sheet">
        {THINGS_TO_ADD.map(({ key, to, Icon }) => (
          <li key={key}>
            <Link to={to} state={QUICK_ADD_STATE} className={`add-sheet__option add-sheet__option--${key}`} onClick={onClose}>
              <span className="add-sheet__icon"><Icon aria-hidden="true" /></span>
              <span className="add-sheet__text">
                <strong>{t(`addSheet.${key}`)}</strong>
                <span className="add-sheet__hint">{t(`addSheet.${key}Hint`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
};

export default AddSheet;
