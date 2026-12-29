import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { formatNumber, parseDecimalInput, supplyUnits } from "@tobeatraveller/shared";
import Sheet from "../../components/sheet/Sheet";

// How much of a product was bought or used, when it was not all of it.
const SupplyQuantitySheet = ({ item, isPurchase, unitLabel, onClose, onConfirm }) => {
  const { t, i18n } = useTranslation();
  const s = (key, vars) => t(`supplies.${key}`, vars);
  const [value, setValue] = useState(String(item.amount));
  const [confirming, setConfirming] = useState(false);
  const allowsDecimals = supplyUnits.find((unit) => unit.value === item.unit)?.allowsDecimals ?? true;

  const confirm = async () => {
    const amount = parseDecimalInput(value);
    if (!(amount > 0) || (!allowsDecimals && !Number.isInteger(amount))) {
      toast.error(s("invalidAmount"));
      return;
    }
    setConfirming(true);
    await onConfirm(amount);
    setConfirming(false);
  };

  return (
    <Sheet
      title={s(isPurchase ? "purchaseTitle" : "consumeTitle", { name: item.name })}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--secondary sheet__cancel" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="button" className="btn btn--primary" onClick={confirm} disabled={confirming}>
            {confirming ? t("common.loading") : s(isPurchase ? "confirmPurchase" : "confirmConsume")}
          </button>
        </>
      }
    >
      <p className="supplies__quantity-hint">
        {s(isPurchase ? "purchaseHint" : "consumeHint", {
          amount: formatNumber(item.amount, i18n.language), unit: unitLabel(item.unit, item.amount),
        })}
      </p>
      <div>
        <label htmlFor="quantity-prompt-amount" className="input__label">{s("amountLabel")}</label>
        <input
          id="quantity-prompt-amount"
          type="text"
          inputMode={allowsDecimals ? "decimal" : "numeric"}
          autoComplete="off"
          className="input__field"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      </div>
    </Sheet>
  );
};

export default SupplyQuantitySheet;
