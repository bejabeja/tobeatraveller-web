import { useTranslation } from "react-i18next";
import { IoCheckmarkCircle, IoLocationOutline } from "react-icons/io5";
import { stepNameHintKey } from "@tobeatraveller/shared";
import FilterPill from "../../components/filters/FilterPill";
import DeleteLink from "../../components/form/DeleteLink";
import UseCurrentLocationButton from "../../components/form/UseCurrentLocationButton";
import Sheet from "../../components/sheet/Sheet";
import { placeCategoriesToPick } from "../../utils/constants/constants";
import { getStepCfg, MOODS } from "./experienceSteps";
import "../../components/form/InputForm.scss";

// The sheet to edit one moment of the plan; `form` is what useExperienceForm returns.
const StepEditSheet = ({ form }) => {
  const { t } = useTranslation();
  const ce = (key, vars) => t(`createExperience.${key}`, vars);
  const { editDraft, setEditDraft, editingKey, locQuery, locResults, locSearching, locating } = form;
  const hasPlace = Boolean(editDraft?.lat || editDraft?.lon) && !locResults.length;

  const change = (fields) => setEditDraft((draft) => ({ ...draft, ...fields }));

  return (
    <Sheet
      title={ce("editMoment")}
      onClose={form.closeEdit}
      footer={(
        <>
          <button type="button" className="btn btn--secondary sheet__cancel" onClick={form.closeEdit}>{t("common.cancel")}</button>
          <button type="button" className="btn btn--primary" onClick={form.saveEdit}>{ce("done")}</button>
        </>
      )}
    >
      <div className="filter-group" role="group" aria-label={ce("typeLabel")}>
        <span className="input__label" aria-hidden="true">{ce("typeLabel")}</span>
        <div className="filter-group__options">
          {placeCategoriesToPick(editDraft?.category).map(({ value }) => {
            const { Icon, key } = getStepCfg(value);
            return (
              <FilterPill key={value} isOn={editDraft?.category === value} onClick={() => change({ category: value })}>
                <Icon aria-hidden="true" /> {t(`placeCategories.${key}`)}
              </FilterPill>
            );
          })}
        </div>
      </div>

      <div className="input">
        <label htmlFor="moment-name" className="input__label">{ce("momentName")}</label>
        <input
          id="moment-name"
          className="input__field"
          value={editDraft?.name ?? ""}
          onChange={(event) => change({ name: event.target.value })}
          placeholder={t(stepNameHintKey(editDraft?.category) ?? "createExperience.nameMomentHint")}
          maxLength={100}
          autoFocus
        />
      </div>

      <div className="input cexp__moment-place">
        <label htmlFor="moment-place" className="input__label">{ce("locationLabel")}</label>
        <div className="cexp__search-box">
          <IoLocationOutline className="cexp__search-icon" aria-hidden="true" />
          <input
            id="moment-place"
            className="cexp__search-input"
            value={locQuery}
            onChange={(event) => form.handleLocInput(event.target.value)}
            placeholder={ce("locationPlaceholder")}
          />
          {locSearching && <span className="cexp__spinner" />}
          {hasPlace && <IoCheckmarkCircle className="cexp__search-check" aria-hidden="true" />}
        </div>
        {locResults.length > 0 && (
          <ul className="cexp__search-results">
            {locResults.map((result, index) => (
              <li key={index}>
                <button type="button" onClick={() => form.selectLoc(result)}>
                  <strong>{result.name}</strong>
                  <small>{result.label}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <UseCurrentLocationButton onClick={form.fillStepFromCurrentLocation} loading={locating} />
      </div>

      <div className="input">
        <label htmlFor="moment-details" className="input__label">{ce("momentDetails")}</label>
        <textarea
          id="moment-details"
          className="input__field"
          value={editDraft?.description ?? ""}
          onChange={(event) => change({ description: event.target.value })}
          placeholder={ce("detailsHint")}
          rows={2}
          maxLength={500}
        />
      </div>

      <div className="filter-group" role="group" aria-label={ce("theFeeling")}>
        <span className="input__label" aria-hidden="true">{ce("theFeeling")}</span>
        <div className="filter-group__options">
          {MOODS.map((mood) => (
            <FilterPill key={mood} isOn={editDraft?.mood === mood} onClick={() => change({ mood: editDraft?.mood === mood ? null : mood })}>
              {ce(`moods.${mood}`)}
            </FilterPill>
          ))}
        </div>
      </div>

      <div className="input">
        <label htmlFor="moment-story" className="input__label">{ce("yourStory")}</label>
        <textarea
          id="moment-story"
          className="input__field"
          value={editDraft?.personalNote ?? ""}
          onChange={(event) => change({ personalNote: event.target.value })}
          placeholder={ce("whyPlaceHint")}
          rows={2}
          maxLength={300}
        />
      </div>

      <DeleteLink onClick={() => form.removeStep(editingKey)}>{ce("remove")}</DeleteLink>
    </Sheet>
  );
};

export default StepEditSheet;
