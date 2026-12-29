import { useTranslation } from "react-i18next";
import {
  IoCartOutline, IoCheckmarkCircle, IoChevronDown, IoChevronUp, IoPencilOutline, IoTimeOutline, IoTrashOutline,
} from "react-icons/io5";
import { isVehicleCheck, MOVE_DOWN, MOVE_UP } from "@tobeatraveller/shared";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";

const PackingItemRow = ({ item, isOnList, isAddingToList, reordering, isFirst, isLast, onToggle, onMove, onEdit, onBuy, onRemove }) => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const isBuyable = !item.checked && !isVehicleCheck(item.name);

  const menu = [
    { key: "edit", label: p("editItem"), Icon: IoPencilOutline, onSelect: () => onEdit(item) },
    ...(isBuyable && !isOnList && !isAddingToList
      ? [{ key: "shopping", label: p("addToShoppingList"), Icon: IoCartOutline, onSelect: () => onBuy(item) }]
      : []),
    { key: "delete", label: t("common.delete"), Icon: IoTrashOutline, onSelect: () => onRemove(item), danger: true },
  ];

  return (
    <div className={`packing-checklist__item${item.checked ? " packing-checklist__item--checked" : ""}`}>
      <label className="packing-checklist__item-label">
        <input type="checkbox" className="tick-box" checked={item.checked} onChange={() => onToggle(item)} />
        <span className="packing-checklist__item-text">
          <span className="packing-checklist__item-name">{item.name}</span>
          {item._pending && (
            <span className={`packing-checklist__item-pending${item._syncFailed ? " packing-checklist__item-pending--failed" : ""}`}>
              <IoTimeOutline aria-hidden="true" /> {t(item._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
            </span>
          )}
        </span>
      </label>
      {item.quantity > 1 && (
        <span className="packing-checklist__item-quantity">{p("quantityBadge", { count: item.quantity })}</span>
      )}
      {reordering ? (
        <>
          <button
            type="button"
            className="packing-checklist__item-move-btn"
            onClick={() => onMove(item, MOVE_UP)}
            disabled={isFirst}
            aria-label={p("moveUp", { name: item.name })}
          >
            <IoChevronUp />
          </button>
          <button
            type="button"
            className="packing-checklist__item-move-btn"
            onClick={() => onMove(item, MOVE_DOWN)}
            disabled={isLast}
            aria-label={p("moveDown", { name: item.name })}
          >
            <IoChevronDown />
          </button>
        </>
      ) : (
        <>
          {isBuyable && isOnList && (
            <span className="packing-checklist__item-on-list" role="img" aria-label={p("onShoppingList")} title={p("onShoppingList")}>
              <IoCheckmarkCircle aria-hidden="true" />
            </span>
          )}
          <TripActionsMenu
            toggleClassName="packing-checklist__item-menu-btn"
            label={`${t("common.moreOptions")}: ${item.name}`}
            items={menu}
          />
        </>
      )}
    </div>
  );
};

export default PackingItemRow;
