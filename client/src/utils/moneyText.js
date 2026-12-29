import { formatAmount } from "@tobeatraveller/shared";

// Each currency on its own, or all of them added up in one when the exchange rates are known.
export const moneyText = (totals, combinedTotal, language, options) => (combinedTotal
  ? `≈ ${formatAmount(combinedTotal.total, combinedTotal.currency, language, options)}`
  : totals.map(({ currency, total }) => formatAmount(total, currency, language, options)).join(" · "));
