import { formatNumber } from "./formatLocale.js";

// A phone keyboard in Spanish, French, German or Italian types a decimal comma: "12,50" is 12.5.
// Empty is null; text that is not a number is NaN, for the form to turn down instead of saving nothing.
export const parseDecimalInput = (text) => {
    const normalized = String(text ?? "").trim().replace(",", ".");
    return normalized === "" ? null : Number(normalized);
};

// "0,00" in Spanish and "0.00" in English: the hint of an amount field, written as it is typed.
export const decimalPlaceholder = (language, digits) =>
    formatNumber(0, language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
