import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoAddOutline } from "react-icons/io5";
import { packingCategories } from "@tobeatraveller/shared";
import FilterPill from "../../components/filters/FilterPill";

const DEFAULT_CATEGORY = "other";

// Adds things one after another: the name goes, the category stays for the next one.
const PackingItemAdd = ({ categoryLabel, onAdd }) => {
  const { t } = useTranslation();
  const p = (key) => t(`packingChecklist.${key}`);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const inputRef = useRef(null);

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed && await onAdd({ name: trimmed, category })) setName("");
  };

  return (
    <div className="packing-checklist__add">
      <form className="packing-checklist__add-row" onSubmit={submit}>
        <input
          ref={inputRef}
          type="text"
          className="input__field"
          placeholder={p("addItemPlaceholder")}
          aria-label={p("addItemPlaceholder")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="btn btn--primary packing-checklist__add-btn" aria-label={p("add")}>
          <IoAddOutline />
        </button>
      </form>
      {name.trim() && (
        <div className="packing-checklist__add-categories" role="group" aria-label={p("categoryLabel")}>
          {packingCategories.map(({ value }) => (
            <FilterPill
              key={value}
              isOn={category === value}
              // Back to the field, so Enter still adds it after choosing.
              onClick={() => { setCategory(value); inputRef.current?.focus(); }}
            >
              {categoryLabel(value)}
            </FilterPill>
          ))}
        </div>
      )}
    </div>
  );
};

export default PackingItemAdd;
