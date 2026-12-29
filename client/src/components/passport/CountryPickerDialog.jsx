import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { countryName, searchCountryCodes } from "@tobeatraveller/shared";
import SearchInput from "../searchInput/SearchInput";
import Sheet from "../sheet/Sheet";
import "../form/TickBox.scss";
import "./CountryPickerDialog.scss";

// Pick the countries someone has been to. `lockedCodes` are already earned
// through activity: shown as marked, but not something to add or remove
// here. `renderActions` gets the current selection, so the owner can save
// it and a visitor can take it to sign-up.
const CountryPickerDialog = ({
  isOpen, onClose, initialSelected = [], lockedCodes = [], onChange, renderActions, note = null,
}) => {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(() => new Set(initialSelected));
  const locked = useMemo(() => new Set(lockedCodes), [lockedCodes]);
  const codes = useMemo(() => searchCountryCodes(query, i18n.language), [query, i18n.language]);

  // Each opening starts from what is saved, not from an unsaved earlier edit.
  useEffect(() => {
    if (!isOpen) return;
    setSelected(new Set(initialSelected));
    setQuery("");
    // initialSelected is read only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const toggle = (code) => {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setSelected(next);
    onChange?.([...next]);
  };

  const markedCount = new Set([...selected, ...locked]).size;

  return (
    <Sheet title={t("passport.pickerTitle")} onClose={onClose} footer={renderActions([...selected])} className="country-picker">
      <SearchInput value={query} onChange={setQuery} placeholder={t("passport.pickerSearch")} label={t("passport.pickerSearch")} />
      <p className="country-picker__count" aria-live="polite">{t("passport.pickerSelected", { count: markedCount })}</p>
      {note && <p className="country-picker__note">{note}</p>}
      {codes.length === 0 ? (
        <p className="country-picker__note">{t("passport.pickerNoResults")}</p>
      ) : (
        <ul className="country-picker__list">
          {codes.map((code) => {
            const isLocked = locked.has(code);
            const isChecked = isLocked || selected.has(code);
            return (
              <li key={code}>
                <label className="country-picker__option">
                  <input
                    type="checkbox"
                    className="tick-box"
                    checked={isChecked}
                    disabled={isLocked}
                    onChange={() => toggle(code)}
                  />
                  <span className="country-picker__name">{countryName(code, i18n.language)}</span>
                  {isLocked && <span className="country-picker__earned">{t("passport.pickerEarned")}</span>}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
};

export default CountryPickerDialog;
