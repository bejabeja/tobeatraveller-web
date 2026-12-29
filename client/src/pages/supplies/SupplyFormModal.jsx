import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { translateValidationMessage, userFacingError } from "@tobeatraveller/shared";
import { IoAddOutline, IoLockClosedOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import { isInventoryCapReachedError, isShoppingListCapReachedError, supplyCategories, supplyUnits } from "@tobeatraveller/shared";
import { InputForm, TextAreaForm } from "../../components/form/InputForm";
import SubmitButton from "../../components/form/SubmitButton";
import { supplyItemSchema } from "../../utils/schemasValidation";
import Sheet from "../../components/sheet/Sheet";
import FilterPill from "../../components/filters/FilterPill";
import EmptyState from "../../components/emptyState/EmptyState";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import { useSuggestionKeys } from "../../hooks/useSuggestionKeys";
import "./SupplyFormModal.scss";

const buildDefaultValues = (item) => ({
  name: item?.name ?? "",
  category: item?.category ?? "food",
  amount: item?.amount != null ? String(item.amount) : "",
  unit: item?.unit ?? "units",
  notes: item?.notes ?? "",
});

// Existing items with the same name (case-insensitive) AND unit are the only ones
// a purchase/use-up will merge with, so suggesting the exact name+unit combos the
// user already has prevents "Manzana" vs "Manzanas" from silently becoming duplicates.
const MAX_SUGGESTIONS = 5;

const SupplyFormModal = ({ item, title, saveLabel, existingItems = [], listType, initialCapReached = false, onClose, onSave }) => {
  const { t } = useTranslation();
  const s = (key, vars) => t(`supplies.${key}`, vars);
  const isEditing = !!item;

  const [suggestions, setSuggestions] = useState([]);
  // The note is rare, so it starts folded unless there already is one.
  const [showNotes, setShowNotes] = useState(Boolean(item?.notes));
  const suggestionsRef = useRef(null);
  // Only meaningful when adding a new item: editing one that already exists
  // must never be blocked by the cap, since it doesn't add a net-new item.
  const [capReached, setCapReached] = useState(!isEditing && initialCapReached);

  const { control, handleSubmit, watch, setValue, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(supplyItemSchema),
    defaultValues: buildDefaultValues(item),
  });
  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(isDirty && !capReached, onClose);

  const categoryOptions = supplyCategories.map(({ value, label }) => ({
    value, label: s(`category.${value}`, label),
  }));
  const unitOptions = supplyUnits.map(({ value, label }) => ({
    value, label: s(`unit.${value}`, label),
  }));

  const selectedCategory = watch("category");
  const selectedUnit = watch("unit");
  const allowsDecimals = supplyUnits.find(u => u.value === selectedUnit)?.allowsDecimals ?? true;
  const amountStep = allowsDecimals ? "0.01" : "1";

  const handleNameChange = (value, onChange) => {
    onChange(value);
    if (!value.trim()) { setSuggestions([]); return; }
    const query = value.trim().toLowerCase();
    const matches = existingItems.filter(existing =>
      existing.name.toLowerCase().includes(query) && existing.name.toLowerCase() !== query
    ).slice(0, MAX_SUGGESTIONS);
    setSuggestions(matches);
  };

  const selectSuggestion = (suggestion) => {
    setValue("name", suggestion.name, { shouldDirty: true });
    setValue("unit", suggestion.unit, { shouldDirty: true });
    setValue("category", suggestion.category, { shouldDirty: true });
    setSuggestions([]);
  };

  const { inputProps, listProps, optionProps } = useSuggestionKeys(suggestions, { onChoose: selectSuggestion, onClose: () => setSuggestions([]) });

  const onSubmit = async (data) => {
    try {
      await onSave({
        name: data.name.trim(),
        category: data.category,
        amount: data.amount,
        unit: data.unit,
        notes: data.notes || null,
      });
    } catch (error) {
      const isCapReached = listType === "shopping" ? isShoppingListCapReachedError(error) : isInventoryCapReachedError(error);
      if (!isEditing && isCapReached) {
        setCapReached(true);
        return;
      }
      toast.error(userFacingError(t, error, s("saveError")));
    }
  };

  return (
    <>
      <Sheet
        as={capReached ? "div" : "form"}
        title={title}
        onClose={requestClose}
        onSubmit={capReached ? undefined : handleSubmit(onSubmit)}
        noValidate={!capReached}
        footer={!capReached && (
          <>
            <button type="button" className="btn btn--secondary sheet__cancel" onClick={requestClose}>{t("common.cancel")}</button>
            <SubmitButton loading={isSubmitting} label={saveLabel} />
          </>
        )}
      >
      {capReached ? (
        <EmptyState Icon={IoLockClosedOutline} title={s("capReachedTitle")} text={s("capReachedDesc", { list: s(listType === "shopping" ? "shoppingListTab" : "inventoryTab") })}>
          <Link to="/subscription" className="btn btn--primary">{t("premium.requiredCta")}</Link>
        </EmptyState>
      ) : (
      <>
        <div className="autocomplete-input" ref={suggestionsRef}>
          <label htmlFor="name" className="input__label">
            {s("nameLabel")}<span className="input__required">*</span>
          </label>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <>
                <input
                  id="name"
                  type="text"
                  value={field.value}
                  onChange={(e) => handleNameChange(e.target.value, field.onChange)}
                  onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                  placeholder={s("namePlaceholder")}
                  autoComplete="off"
                  className={`input__field ${errors.name ? "input__field--invalid" : ""}`}
                  {...inputProps}
                />
                <div className="input__footer">
                  <div className="input__error">{translateValidationMessage(t, errors.name?.message) || " "}</div>
                </div>
                {suggestions.length > 0 && (
                  <ul className="autocomplete-dropdown" aria-label={s("nameLabel")} {...listProps}>
                    {suggestions.map((sug, index) => (
                      <li key={`${sug.name}-${sug.unit}`} onMouseDown={(event) => event.preventDefault()} {...optionProps(index)}>
                        <strong>{sug.name}</strong>
                        <small> · {s(`unit.${sug.unit}`, sug.unit)}</small>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          />
        </div>

        <InputForm
          label={s("amountLabel")}
          name="amount"
          control={control}
          error={errors.amount}
          type="number"
          inputProps={{ step: amountStep, min: amountStep }}
          required
        />

        <div className="supply-form__field">
          <span className="input__label">{s("unitLabel")}<span className="input__required">*</span></span>
          <div className="supply-form__chips" role="group" aria-label={s("unitLabel")}>
            {unitOptions.map(({ value, label }) => (
              <FilterPill key={value} isOn={selectedUnit === value} onClick={() => setValue("unit", value, { shouldValidate: true, shouldDirty: true })}>
                {label}
              </FilterPill>
            ))}
          </div>
          {errors.unit && <div className="input__error">{translateValidationMessage(t, errors.unit.message)}</div>}
        </div>

        <div className="supply-form__field">
          <span className="input__label">{s("categoryLabel")}<span className="input__required">*</span></span>
          <div className="supply-form__chips" role="group" aria-label={s("categoryLabel")}>
            {supplyCategories.map(({ value }) => (
              <FilterPill key={value} isOn={selectedCategory === value} onClick={() => setValue("category", value, { shouldValidate: true, shouldDirty: true })}>
                {categoryOptions.find((option) => option.value === value)?.label}
              </FilterPill>
            ))}
          </div>
          {errors.category && <div className="input__error">{translateValidationMessage(t, errors.category.message)}</div>}
        </div>

        {showNotes ? (
          <TextAreaForm
            label={s("notesLabel")}
            name="notes"
            control={control}
            error={errors.notes}
            maxLength={500}
          />
        ) : (
          <button type="button" className="supply-form__notes-toggle" onClick={() => setShowNotes(true)}>
            <IoAddOutline aria-hidden="true" /> {s("addNote")}
          </button>
        )}

      </>
      )}
      </Sheet>
      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default SupplyFormModal;
