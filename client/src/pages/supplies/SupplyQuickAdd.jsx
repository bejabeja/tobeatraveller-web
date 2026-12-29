import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IoAddOutline } from "react-icons/io5";
import { quickAddCategory, suggestSupplies, supplyCategories } from "@tobeatraveller/shared";
import FilterPill from "../../components/filters/FilterPill";

// Adds a product by its name, or one had before from the suggestions. `onAdd` gets the text
// and the category picked, and answers whether it was added.
const SupplyQuickAdd = ({ inputRef, placeholder, knownItems, listedItems, categoryLabel, unitLabel, onAdd }) => {
  const { t } = useTranslation();
  const s = (key) => t(`supplies.${key}`);
  const [name, setName] = useState("");
  // null until the person picks one: the name then says where it goes (quickAddCategory).
  const [pickedCategory, setPickedCategory] = useState(null);
  const [adding, setAdding] = useState(false);
  const category = quickAddCategory(name, pickedCategory);
  const suggestions = suggestSupplies(knownItems, name, listedItems);

  const add = async (text) => {
    setAdding(true);
    if (await onAdd(text, pickedCategory)) setName("");
    setAdding(false);
  };

  return (
    <div className="supplies__add">
      <form className="supplies__add-row" onSubmit={(event) => { event.preventDefault(); add(name); }}>
        <input
          ref={inputRef}
          type="text"
          className="input__field"
          placeholder={placeholder}
          aria-label={placeholder}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={255}
        />
        <button type="submit" className="btn btn--primary supplies__add-btn" aria-label={s("add")} disabled={adding}>
          <IoAddOutline />
        </button>
      </form>

      {name.trim() && (
        <div className="supplies__cat-chips" role="group" aria-label={s("categoryLabel")}>
          {supplyCategories.map(({ value }) => (
            <FilterPill
              key={value}
              isOn={category === value}
              // Back to the field, so Enter still adds the product after choosing.
              onClick={() => { setPickedCategory(value); inputRef.current?.focus(); }}
            >
              {categoryLabel(value)}
            </FilterPill>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <ul className="supplies__suggestions" aria-label={placeholder}>
          {suggestions.map((suggestion) => (
            <li key={`${suggestion.name}-${suggestion.unit}`}>
              <button
                type="button"
                className="supplies__suggestion"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(suggestion.name)}
              >
                <strong>{suggestion.name}</strong>
                <small>{categoryLabel(suggestion.category)} · {unitLabel(suggestion.unit, 1)}</small>
                <IoAddOutline aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SupplyQuickAdd;
