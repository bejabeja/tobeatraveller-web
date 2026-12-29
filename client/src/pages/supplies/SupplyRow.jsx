import { useTranslation } from "react-i18next";
import { IoBagCheckOutline, IoPencilOutline, IoTimeOutline, IoTrashOutline } from "react-icons/io5";
import { formatNumber, isDerivedItem } from "@tobeatraveller/shared";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";

// Things counted one by one: the number says it all.
const COUNTED_UNIT = "units";

// One product, on the shopping list (to tick as bought) or in the van (to use up).
const SupplyRow = ({ item, isShopping, isBought, unitLabel, onToggleBought, onUse, onEdit, onBuyAmount, onRemove }) => {
  const { t, i18n } = useTranslation();
  const s = (key, vars) => t(`supplies.${key}`, vars);
  // What a purchase or use still waiting to be sent will create has no id
  // on the server to act on until that change is sent.
  const canAct = !isDerivedItem(item);
  const amount = formatNumber(item.amount, i18n.language);
  const amountLabel = item.unit === COUNTED_UNIT ? amount : `${amount} ${unitLabel(item.unit, item.amount)}`;

  const menu = [
    { key: "edit", label: t("common.edit"), Icon: IoPencilOutline, onSelect: () => onEdit(item) },
    ...(isShopping ? [{ key: "amount", label: s("differentAmount"), Icon: IoBagCheckOutline, onSelect: () => onBuyAmount(item) }] : []),
    { key: "delete", label: t("common.delete"), Icon: IoTrashOutline, onSelect: () => onRemove(item), danger: true },
  ];

  const text = (
    <span className="supplies__row-text">
      <span className="supplies__row-name">{item.name}</span>
      {item.notes && <small className="supplies__row-notes">{item.notes}</small>}
      {item._pending && (
        <small className={`supplies__row-pending${item._syncFailed ? " supplies__row-pending--failed" : ""}`}>
          <IoTimeOutline aria-hidden="true" /> {t(item._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
        </small>
      )}
    </span>
  );

  return (
    <div className={`supplies__row${isBought ? " supplies__row--checked" : ""}`}>
      {isShopping ? (
        <label className="supplies__row-label">
          <input
            type="checkbox"
            className="tick-box"
            checked={isBought}
            disabled={!canAct}
            onChange={() => onToggleBought(item)}
            aria-label={s("markPurchased")}
          />
          {text}
        </label>
      ) : (
        <div className="supplies__row-label">{text}</div>
      )}
      <span className="supplies__row-amount">{amountLabel}</span>
      {!isShopping && canAct && (
        <button
          type="button"
          className="supplies__use-btn"
          onClick={() => onUse(item)}
          title={s("markUsedUp")}
        >
          {s("useItem")}
        </button>
      )}
      {!isBought && canAct && <TripActionsMenu toggleClassName="supplies__row-menu-btn" items={menu} />}
    </div>
  );
};

export default SupplyRow;
