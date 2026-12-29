import { useTranslation } from "react-i18next";
import { useSuggestionKeys } from "../../hooks/useSuggestionKeys";

const NO_SUGGESTIONS = [];

// A text field with the places found for what is written in it, to choose one by tap or by keyboard.
const SuggestionField = ({ suggestions, isLoading, isOpen, onChoose, onClose, listLabel, footer, inputRef, ...fieldProps }) => {
  const { t } = useTranslation();
  const { inputProps, listProps, optionProps } = useSuggestionKeys(isOpen && !isLoading ? suggestions : NO_SUGGESTIONS, { onChoose, onClose });

  return (
    <div className="autocomplete-input__field-wrapper">
      <input type="text" autoComplete="off" ref={inputRef} {...fieldProps} {...inputProps} />
      {footer}
      {isOpen && (isLoading ? (
        <div className="autocomplete-dropdown autocomplete-dropdown--loading" role="status">{t("common.loading")}</div>
      ) : (
        <ul className="autocomplete-dropdown" aria-label={listLabel} {...listProps}>
          {suggestions.map((place, index) => (
            <li key={`${place.label}-${index}`} {...optionProps(index)}>{place.label}</li>
          ))}
        </ul>
      ))}
    </div>
  );
};

export default SuggestionField;
