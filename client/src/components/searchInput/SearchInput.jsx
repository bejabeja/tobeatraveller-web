import { IoCloseOutline, IoSearchOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import "./SearchInput.scss";

const SearchInput = ({ value, onChange, placeholder, label, name, autoFocus = false }) => {
  const { t } = useTranslation();

  return (
    <div className="search-input">
      <IoSearchOutline className="search-input__icon" aria-hidden="true" />
      <input
        type="search"
        className="search-input__field"
        name={name}
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <button type="button" className="search-input__clear" onClick={() => onChange("")} aria-label={t("explore.clearSearch")}>
          <IoCloseOutline aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default SearchInput;
