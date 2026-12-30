import { useEffect, useRef, useState } from "react";
import { useController, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { IoAddOutline, IoMoonOutline, IoTrashOutline } from "react-icons/io5";
import { MdClose, MdKeyboardArrowDown, MdKeyboardArrowRight, MdKeyboardArrowUp } from "react-icons/md";
import toast from "react-hot-toast";
import { aiPaceOptions, dayPlacesPreview, daysToFold, DEFAULT_AI_PACE, isPremiumRequiredError, placeName } from "@tobeatraveller/shared";
import { getCategoryIcon } from "../../../assets/icons";
import AiGenerationUpsell from "../../../components/aiGenerationUpsell/AiGenerationUpsell";
import AiIntentionField from "./AiIntentionField";
import AutocompletePlaceInput from "../../../components/form/AutocompletePlaceInput";
import SelectMenu from "../../../components/form/SelectMenu";
import Modal from "../../../components/modal/Modal";
import { TextAreaForm } from "../../../components/form/InputForm";
import { placeCategoriesToPick } from "../../../utils/constants/constants";
import { aiRouteErrorMessage, planRouteWithAI, UNPICKED_PLACE_CATEGORY } from "../../../utils/aiRoute";
import AiGeneratingNotice from "../../../components/aiGeneratingNotice/AiGeneratingNotice";

const PLACE_TO_SLEEP_CATEGORY = "camping";

const placeCardId = (index) => `place-card-${index}`;

const PlacesForm = ({
  title,
  control, errors, fields, append, remove, replace, move,
  destination, days, setDays, isPublic, tripDays,
  category, numberOfTravellers, budget, currency,
  pace: controlledPace, setPace: setControlledPace,
  intention: controlledIntention, setIntention: setControlledIntention, onEstimatedBudget,
  openPlaceIndex = null, withAI = true,
}) => {
  const { t, i18n } = useTranslation();
  const f = (key, vars) => t(`itineraryForm.${key}`, vars);

  const maxDay = days.length > 0 ? Math.max(...days) : 0;
  const prevIsPublic = useRef(isPublic);
  const dayJustAddedTo = useRef(null);
  const [confirmRemoveDay, setConfirmRemoveDay] = useState(null);
  const [aiShown, setAiShown] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);
  const [aiPremiumRequired, setAiPremiumRequired] = useState(false);
  const [uncontrolledPace, setUncontrolledPace] = useState(DEFAULT_AI_PACE);
  const pace = controlledPace ?? uncontrolledPace;
  const setPace = setControlledPace ?? setUncontrolledPace;
  const [uncontrolledIntention, setUncontrolledIntention] = useState("");
  const intention = controlledIntention ?? uncontrolledIntention;
  const setIntention = setControlledIntention ?? setUncontrolledIntention;
  const [foldedDays, setFoldedDays] = useState(() => new Set());
  // From 0, so places already there when the form appears (the edit page
  // shows it once the trip has loaded) count as arriving at once too.
  const previousPlaceCount = useRef(0);
  const foldOnceDaysArrive = useRef(false);
  const placeValues = useWatch({ control, name: "places" }) ?? [];

  // Places and days can arrive in separate renders: the folding waits until
  // both are there.
  useEffect(() => {
    if (previousPlaceCount.current === 0 && fields.length > 0) foldOnceDaysArrive.current = true;
    previousPlaceCount.current = fields.length;
    if (!foldOnceDaysArrive.current) return;
    if (!fields.every((field) => days.includes(field.dayNumber ?? 1))) return;
    foldOnceDaysArrive.current = false;
    const openDay = fields[openPlaceIndex]?.dayNumber;
    setFoldedDays(new Set(daysToFold(days, fields.length).filter((day) => day !== openDay)));
  }, [fields, days, openPlaceIndex]);

  useEffect(() => {
    if (openPlaceIndex === null) return;
    const card = document.getElementById(placeCardId(openPlaceIndex));
    card?.scrollIntoView({ block: "center" });
    card?.querySelector("input")?.focus({ preventScroll: true });
  }, [openPlaceIndex]);

  useEffect(() => {
    if (isPublic && !prevIsPublic.current) {
      const emptyDay = days.find((d) => !fields.some((f) => (f.dayNumber ?? 1) === d));
      if (emptyDay) {
        document.getElementById(`day-section-${emptyDay}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
    prevIsPublic.current = isPublic;
  }, [isPublic, days, fields]);

  useEffect(() => {
    if (dayJustAddedTo.current === null) return;
    const inputs = [...document.querySelectorAll(`#day-places-${dayJustAddedTo.current} .form__place-name input`)];
    dayJustAddedTo.current = null;
    inputs.find((input) => !input.value)?.focus();
  }, [fields.length]);

  const nightOf = (dayFields) => {
    const last = dayFields.at(-1);
    return last && placeValues[last.index]?.category === PLACE_TO_SLEEP_CATEGORY ? last : null;
  };

  // A stop goes before the place to sleep: the night is always the end of the day.
  const handleAddPlace = (dayNumber, { night, category = UNPICKED_PLACE_CATEGORY } = {}) => {
    append({ description: "", infoPlace: {}, category, dayNumber });
    if (night) move(fields.length, night.index);
    dayJustAddedTo.current = dayNumber;
  };

  const handleAddDay = () => setDays((prev) => [...prev, maxDay + 1]);

  // From what is written now: `fields` is a copy from the last time a place was added or moved,
  // and carries its own id in the place of the saved one.
  const handleRemoveDay = (dayToRemove) => {
    const remaining = placeValues
      .filter((place) => (place.dayNumber ?? 1) !== dayToRemove)
      .map((place) => {
        const day = place.dayNumber ?? 1;
        return { ...place, dayNumber: day > dayToRemove ? day - 1 : day };
      });
    replace(remaining);
    const shiftDays = (dayNumbers) =>
      [...dayNumbers].filter((d) => d !== dayToRemove).map((d) => (d > dayToRemove ? d - 1 : d));
    setDays(shiftDays);
    setFoldedDays((prev) => new Set(shiftDays(prev)));
    setConfirmRemoveDay(null);
  };

  const handleMoveToDay = (fieldIndex, newDay) => {
    replace(placeValues.map((place, index) => (index === fieldIndex ? { ...place, dayNumber: newDay } : place)));
  };

  const toggleDay = (day) => setFoldedDays((prev) => {
    const next = new Set(prev);
    if (next.has(day)) next.delete(day); else next.add(day);
    return next;
  });

  const daysWithPlaces = days.filter((day) => fields.some((field) => (field.dayNumber ?? 1) === day));
  const allFolded = daysWithPlaces.length > 0 && daysWithPlaces.every((day) => foldedDays.has(day));
  const toggleAllDays = () => setFoldedDays(allFolded ? new Set() : new Set(daysWithPlaces));

  const handleAutoGenerateDays = () => {
    setDays(Array.from({ length: tripDays }, (_, i) => i + 1));
  };

  const handleGenerateWithAI = () => {
    if (!destination?.name) return;
    if (fields.length > 0) {
      setShowRegenConfirm(true);
      return;
    }
    runGenerateWithAI();
  };

  const runGenerateWithAI = async ({ keepMine = false } = {}) => {
    setShowRegenConfirm(false);
    const keptPlaces = keepMine ? placeValues.filter((place) => place.infoPlace?.name?.trim()) : [];
    setAiPremiumRequired(false);
    const totalDays = tripDays || days.length || 1;
    setIsGenerating(true);
    try {
      const route = await planRouteWithAI({
        destination, days: totalDays, category, numberOfTravellers, budget, currency, pace,
        language: i18n.language, intention, keptPlaces,
      });
      replace(route.places);
      if (route.estimatedBudget) onEstimatedBudget?.(route.estimatedBudget);
      setDays(route.days);
      setFoldedDays(new Set(daysToFold(route.days, route.places.length)));
      toast.success(f("generated"));
    } catch (error) {
      if (isPremiumRequiredError(error)) {
        setAiPremiumRequired(true);
      } else {
        toast.error(aiRouteErrorMessage(t, error));
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="form__places">
      {tripDays > days.length && (
        <div className="form__days-sync-hint">
          <span>{f("tripIsDays", { tripDays, count: days.length })}</span>
          <button type="button" className="form__days-sync-btn" onClick={handleAutoGenerateDays}>
            {f("setToDays", { count: tripDays })}
          </button>
        </div>
      )}

      {(title || daysWithPlaces.length > 1) && (
        <div className="form__subtitle-row">
          {title && <h2 className="form__subtitle">{title}</h2>}
          {daysWithPlaces.length > 1 && (
            <button type="button" className="form__days-fold-all" onClick={toggleAllDays}>
              {allFolded ? f("unfoldAllDays") : f("foldAllDays")}
            </button>
          )}
        </div>
      )}

      {days.map((day) => {
        const dayFields = fields
          .map((field, index) => ({ ...field, index }))
          .filter((f) => (f.dayNumber ?? 1) === day);
        // A day with a place still to fix stays open, or its error would be hidden.
        const hasErrors = dayFields.some(({ index }) => errors?.places?.[index]);
        const isFolded = foldedDays.has(day) && dayFields.length > 0 && !hasErrors;
        const dayPlacesId = `day-places-${day}`;
        const dayCount = (
          <span className="form__day-count">
            {t("itineraryForm.placesInDay", { count: dayFields.length })}
          </span>
        );
        const night = nightOf(dayFields);
        const preview = isFolded && dayPlacesPreview(dayFields.map(({ index }) => placeValues[index]?.infoPlace?.name));

        return (
          <div key={day} id={`day-section-${day}`} className="form__day-section">
            <div className="form__day-header">
              <h2 className="form__day-title">
                {dayFields.length > 0 ? (
                  <button
                    type="button"
                    className="form__day-toggle"
                    onClick={() => toggleDay(day)}
                    aria-expanded={!isFolded}
                    aria-controls={isFolded ? undefined : dayPlacesId}
                  >
                    {isFolded ? <MdKeyboardArrowRight aria-hidden="true" /> : <MdKeyboardArrowDown aria-hidden="true" />}
                    {f("dayTitle", { day })}
                    {dayCount}
                  </button>
                ) : (
                  <>{f("dayTitle", { day })}{!isPublic && <span className="form__day-count">{t("planTrip.noStopsYet")}</span>}</>
                )}
              </h2>

              {days.length > 1 && (
                confirmRemoveDay === day ? (
                  <div className="form__day-confirm-remove">
                    <span>{f("removeDayWithPlaces", { day, count: dayFields.length })}</span>
                    <button type="button" className="form__day-remove-btn" onClick={() => handleRemoveDay(day)}>
                      {f("removeDayConfirm")}
                    </button>
                    <button type="button" className="form__day-confirm-cancel" onClick={() => setConfirmRemoveDay(null)}>
                      {f("removeDayCancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="form__day-remove-icon"
                    onClick={() => dayFields.length > 0 ? setConfirmRemoveDay(day) : handleRemoveDay(day)}
                    aria-label={`${f("removeDay")}: ${f("dayTitle", { day })}`}
                  >
                    <IoTrashOutline aria-hidden="true" />
                  </button>
                )
              )}
            </div>

            {dayFields.length === 0 && isPublic && <p className="form__day-empty-warning">{f("addPlaceWarning")}</p>}

            {isFolded ? (
              <p className="form__day-preview">
                {[preview.names.join(" · "), preview.moreCount > 0 && f("dayMorePlaces", { count: preview.moreCount })]
                  .filter(Boolean).join(" ")}
              </p>
            ) : (
              <div id={dayPlacesId} className="form__day-places">
                {dayFields.map(({ id, index }, position) => (
                  <PlaceField
                    key={id}
                    index={index}
                    number={position + 1}
                    isNight={night?.index === index}
                    startsOpen={openPlaceIndex === index}
                    control={control}
                    errors={errors}
                    remove={remove}
                    destination={destination}
                    days={days}
                    currentDay={day}
                    isFirst={position === 0}
                    isLast={position === dayFields.length - 1}
                    onMoveUp={() => move(index, dayFields[position - 1].index)}
                    onMoveDown={() => move(index, dayFields[position + 1].index)}
                    onMoveToDay={(newDay) => handleMoveToDay(index, newDay)}
                  />
                ))}

                <div className="form__day-add">
                  <button type="button" className="btn btn--secondary btn--sm" onClick={() => handleAddPlace(day, { night })} aria-label={f("addPlaceToDay", { day })}>
                    <IoAddOutline aria-hidden="true" /> {t("planTrip.addStop")}
                  </button>
                  {!night && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleAddPlace(day, { category: PLACE_TO_SLEEP_CATEGORY })}
                      aria-label={t("planTrip.addNightToDay", { day })}
                    >
                      <IoAddOutline aria-hidden="true" /> {t("planTrip.addNight")}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      <button type="button" className="btn btn--ghost form__add-day" onClick={handleAddDay}>
        {f("addDay", { day: maxDay + 1 })}
      </button>

      {withAI && !aiShown && (
        <button type="button" className="btn btn--link form__fill-with-ai" onClick={() => setAiShown(true)}>
          {t("planTrip.fillWithAI")}
        </button>
      )}
      {aiShown && (
        <div className="form__ai-panel">
          <AiIntentionField
            intention={intention} setIntention={setIntention}
            destinationName={placeName(destination)} disabled={isGenerating}
          />
          <div className="form__ai-controls">
            <SelectMenu
              ariaLabel={f("paceLabel")}
              disabled={isGenerating}
              options={aiPaceOptions.map(({ value, labelKey, descKey }) => ({ value, label: `${f(labelKey)} – ${f(descKey)}` }))}
              value={pace}
              onChange={setPace}
            />
            <button
              type="button"
              className="btn btn--secondary btn--sm form__ai-btn"
              onClick={handleGenerateWithAI}
              disabled={isGenerating || !destination?.name}
              title={!destination?.name ? f("setDestinationFirst") : f("generateWithAIHint")}
            >
              {isGenerating ? f("generating") : f("generateWithAI")}
            </button>
          </div>
          {isGenerating && <AiGeneratingNotice>{f("generatingNotice")}</AiGeneratingNotice>}
          {aiPremiumRequired && <AiGenerationUpsell onDismiss={() => setAiPremiumRequired(false)} />}
        </div>
      )}

      <Modal
        isOpen={showRegenConfirm}
        onClose={() => setShowRegenConfirm(false)}
        onConfirm={() => runGenerateWithAI({ keepMine: true })}
        title={f("completeRouteTitle")}
        description={f("completeRouteDesc", { count: fields.length })}
        confirmText={f("completeRoute")}
      >
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => runGenerateWithAI()}>
          {f("startRouteOver")}
        </button>
      </Modal>
    </div>
  );
};

const PlaceField = ({
  control, index, number, isNight, startsOpen, errors, remove, destination,
  days, currentDay, isFirst, isLast, onMoveUp, onMoveDown, onMoveToDay,
}) => {
  const { t } = useTranslation();
  const f = (key, vars) => t(`itineraryForm.${key}`, vars);
  const descriptionValue = useWatch({ control, name: `places.${index}.description` });
  const name = useWatch({ control, name: `places.${index}.infoPlace` })?.name;
  // A place still to be named has nothing to read in one line.
  const [isOpen, setIsOpen] = useState(startsOpen || !name);
  const hasError = Boolean(errors?.places?.[index]);
  const [showDescription, setShowDescription] = useState(!!descriptionValue);
  const { field: categoryField } = useController({ control, name: `places.${index}.category` });
  // Only while the person has not picked a type: theirs is never changed.
  const takeTypeOfPlace = (place) => {
    if (place?.suggestedCategory && (!categoryField.value || categoryField.value === UNPICKED_PLACE_CATEGORY)) {
      categoryField.onChange(place.suggestedCategory);
    }
  };

  const marker = isNight
    ? <IoMoonOutline className="form__place-night" aria-label={t("itinerary.sleep")} />
    : <span className="stop-number" aria-hidden="true">{number}</span>;

  if (!isOpen && !hasError) {
    return (
      <div id={placeCardId(index)} className={`form__place-row${isNight ? " form__place-row--night" : ""}`}>
        <button type="button" className="form__place-open" aria-expanded={false} onClick={() => setIsOpen(true)}>
          {marker}
          <span className="form__place-row-name">{name}</span>
          <MdKeyboardArrowDown aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div id={placeCardId(index)} className="form__place-card">
      <div className="form__place-card-top">
        {marker}
        <div className="form__place-move-btns">
          <button type="button" className="form__place-move-btn" onClick={onMoveUp} disabled={isFirst} aria-label={f("movePlaceUp")}>
            <MdKeyboardArrowUp />
          </button>
          <button type="button" className="form__place-move-btn" onClick={onMoveDown} disabled={isLast} aria-label={f("movePlaceDown")}>
            <MdKeyboardArrowDown />
          </button>
        </div>

        <div className="form__place-card-body">
          <div className="form__place-name">
            <AutocompletePlaceInput
              name={`places.${index}.infoPlace`}
              label={f("placeName")}
              control={control}
              error={errors?.places?.[index]?.infoPlace}
              destination={destination}
              onPlaceChosen={takeTypeOfPlace}
            />
          </div>

          <PlaceCategoryPicker value={categoryField.value || UNPICKED_PLACE_CATEGORY} onChange={categoryField.onChange} />

          {showDescription ? (
            <TextAreaForm
              name={`places.${index}.description`}
              label={f("descriptionOptional")}
              control={control}
              error={errors?.places?.[index]?.description}
              maxLength={500}
            />
          ) : (
            <button type="button" className="form__add-description-btn" onClick={() => setShowDescription(true)}>
              {f("addDescription")}
            </button>
          )}

          {days.length > 1 && (
            <div className="form__place-move-day">
              <span className="form__place-move-day-label">{f("moveTo")}</span>
              {days.filter((d) => d !== currentDay).map((d) => (
                <button key={d} type="button" className="form__place-move-day-btn" onClick={() => onMoveToDay(d)}>
                  {f("moveToDay", { day: d })}
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="form__place-delete-btn" onClick={() => remove(index)} aria-label={f("deletePlace")}>
          <MdClose />
        </button>
      </div>
      {name && (
        <button type="button" className="btn btn--ghost form__place-done" aria-expanded onClick={() => setIsOpen(false)}>
          {t("planTrip.stopDone")}
        </button>
      )}
    </div>
  );
};

const PlaceCategoryPicker = ({ value, onChange }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const CurrentIcon = getCategoryIcon(value);
  const currentLabel = t(`placeCategories.${value}`);

  const pick = (category) => {
    onChange(category);
    setIsOpen(false);
  };

  return (
    <div className="form__place-type">
      <button
        type="button"
        className="form__place-type-toggle"
        aria-expanded={isOpen}
        aria-label={t("itineraryForm.placeType", { type: currentLabel })}
        onClick={() => setIsOpen((open) => !open)}
      >
        <CurrentIcon aria-hidden="true" />
        <span>{currentLabel}</span>
        <MdKeyboardArrowDown aria-hidden="true" className={isOpen ? "form__place-type-arrow--open" : undefined} />
      </button>
      {isOpen && (
        <div className="form__icon-group form__icon-group--compact">
          {placeCategoriesToPick(value).map((type) => {
            const Icon = getCategoryIcon(type.value);
            return (
              <button
                type="button"
                key={type.value}
                aria-pressed={value === type.value}
                className={`form__icon-group-button only-icon form__icon-group-button--labelled ${value === type.value ? "selected" : ""}`}
                onClick={() => pick(type.value)}
              >
                <Icon aria-hidden="true" />
                <span>{t(`placeCategories.${type.value}`)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PlacesForm;
