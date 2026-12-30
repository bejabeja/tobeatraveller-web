import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {
  departureCheckGroups, FREE_PLAN_LIMITS, isPackingListCapReachedError, PACKING_TEMPLATES, packingTemplateItems, toAppLanguage, userFacingError,
} from "@tobeatraveller/shared";
import JoinSheet from "../../components/joinSheet/JoinSheet";
import Notice from "../../components/notice/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSaveWithAccount } from "../../hooks/useSaveWithAccount";
import { createPackingList } from "../../services/packingChecklist";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { clearDepartureTicks, readDepartureTicks, saveDepartureTicks } from "../../utils/departureTicksStorage";
import { OPEN_CALCULATOR_PATH } from "../../utils/openToolPaths";
import { countChecklistSaved } from "../../utils/visitCount";
import PackingProgress from "../packingChecklist/PackingProgress";
import OpenTool from "./OpenTool";
import "../../components/form/TickBox.scss";

const LISTS_PATH = "/packing-checklist";
const PENDING_SAVE = "checklist";

// What to check before driving off, ticked without an account: it stays in this browser.
const OpenChecklist = () => {
  const { t, i18n } = useTranslation();
  const c = (key, vars) => t(`openTools.checklist.${key}`, vars);
  const navigate = useNavigate();
  const language = toAppLanguage(i18n.language);
  const groups = departureCheckGroups(language);
  const total = groups.reduce((sum, { checks }) => sum + checks.length, 0);
  const [ticked, setTicked] = useState(readDepartureTicks);
  const [isSaving, setIsSaving] = useState(false);
  const [capReached, setCapReached] = useState(false);
  usePageMeta({ title: c("title"), description: c("description") });

  const changeTicks = (positions) => {
    setTicked(positions);
    saveDepartureTicks(positions);
  };
  const toggle = (position) => changeTicks(
    ticked.includes(position) ? ticked.filter((other) => other !== position) : [...ticked, position]
  );

  const saveToMyLists = async () => {
    setIsSaving(true);
    setCapReached(false);
    try {
      const items = packingTemplateItems(PACKING_TEMPLATES.DEPARTURE, language)
        .map((item, position) => ({ ...item, checked: ticked.includes(position) }));
      const list = await createPackingList({ name: t("packingChecklist.templates.departure.name"), items });
      trackEvent(ANALYTICS_EVENTS.PACKING_LIST_CREATED, { template: PACKING_TEMPLATES.DEPARTURE, for_trip: false });
      countChecklistSaved();
      clearDepartureTicks();
      navigate(`${LISTS_PATH}/${list.id}`);
    } catch (error) {
      if (isPackingListCapReachedError(error)) setCapReached(true);
      else toast.error(userFacingError(t, error, t("packingChecklist.saveError")));
      setIsSaving(false);
    }
  };
  const { isAuthenticated, isJoining, save, stopJoining } = useSaveWithAccount(PENDING_SAVE, saveToMyLists);

  const count = (checked, all) => t("packingChecklist.count", { checked, total: all });
  const isDone = ticked.length === total;

  return (
    <OpenTool
      kicker={c("kicker")}
      title={c("title")}
      save={(
        <>
          <h2 className="open-tool__save-title">{c("saveTitle")}</h2>
          <p className="open-tool__save-text">{c("saveText")}</p>
          {capReached ? (
            <Notice kind="warning">
              {t("packingChecklist.listCapTitle", { limit: FREE_PLAN_LIMITS.packingLists })} <Link to={LISTS_PATH}>{c("openLists")}</Link>
            </Notice>
          ) : (
            <button type="button" className="btn btn--primary" onClick={save} disabled={isSaving} aria-busy={isSaving}>
              {isSaving ? t("common.saving") : c(isAuthenticated ? "saveToLists" : "save")}
            </button>
          )}
          {!isAuthenticated && <p className="open-tool__save-note open-tool__save-note--wide">{c("hereOnly")}</p>}
        </>
      )}
      more={(
        <>
          {ticked.length > 0 && (
            <button type="button" className="btn btn--link" onClick={() => changeTicks([])}>{t("packingChecklist.restart")}</button>
          )}
          <Link to={OPEN_CALCULATOR_PATH} className="btn btn--link">{c("toCalculator")}</Link>
        </>
      )}
    >
      <div className="open-tool__progress">
        <PackingProgress checked={ticked.length} total={total} />
        <span>{count(ticked.length, total)}</span>
      </div>
      <div className="open-tool__groups">
        {groups.map(({ id, checks }) => (
          <section key={id} aria-labelledby={`checks-${id}`}>
            <div className="open-tool__group-top">
              <h2 id={`checks-${id}`}>{c(id)}</h2>
              <span>{count(checks.filter(({ position }) => ticked.includes(position)).length, checks.length)}</span>
            </div>
            <ul className="open-tool__checks">
              {checks.map(({ name, position }) => (
                <li key={position}>
                  <label className="open-tool__check">
                    <input type="checkbox" className="tick-box" checked={ticked.includes(position)} onChange={() => toggle(position)} />
                    <span>{name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {isDone && <Notice kind="done">{c("allDone")}</Notice>}

      {isJoining && <JoinSheet title={c("joinTitle")} text={c("joinText")} note={c("joinNote")} onClose={stopJoining} />}
    </OpenTool>
  );
};

export default OpenChecklist;
