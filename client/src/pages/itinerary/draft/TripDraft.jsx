import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { formatBudgetAmount, formatTripDates, parseDecimalInput, translateApiError } from "@tobeatraveller/shared";
import JoinSheet from "../../../components/joinSheet/JoinSheet";
import Modal from "../../../components/modal/Modal";
import Notice from "../../../components/notice/Notice";
import PageHeader from "../../../components/pageHeader/PageHeader";
import { usePageMeta } from "../../../hooks/usePageMeta";
import { useIsPhone } from "../../../hooks/useScreen";
import { useUploadCopiedTrip } from "../../../hooks/useUploadCopiedTrip";
import { selectIsAuthenticated } from "../../../store/auth/authSelectors";
import { clearCopiedTrip, readCopiedTrip, saveCopiedTrip } from "../../../utils/copiedTripStorage";
import { lastDayOf } from "../../../utils/lastDayOf";
import { forgetToSave, rememberToSave, takeToSave } from "../../../utils/pendingSave";
import { copiedTripSchema } from "../../../utils/schemasValidation";
import { firstErrorMessage } from "../create/firstErrorMessage";
import StopsMap from "../create/plan/StopsMap";
import PlacesForm from "../sectionsForm/PlacesForm";
import TripPreview from "../TripPreview";
import { copiedTripBody } from "./copiedTripBody";
import DraftDetailsSheet, { DRAFT_DETAILS } from "./DraftDetailsSheet";
import "../create/CreateItinerary.scss";
import "../create/plan/PlanTrip.scss";
import "./TripDraft.scss";

const DRAFT_SAVE_DELAY_MS = 600;

// Someone else's route, copied to this browser and free to change before having an account.
const TripDraft = () => {
  const { id } = useParams();
  const { state } = useLocation();
  // The copy that comes with the link is for a browser that did not let the page keep it.
  const [draft] = useState(() => readCopiedTrip(id) ?? state?.copiedTrip);

  if (!draft) return <Navigate to={`/itinerary/${id}`} replace />;
  return <DraftEditor tripId={id} draft={draft} />;
};

const DraftEditor = ({ tripId, draft }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [days, setDays] = useState(draft.days);
  const [detail, setDetail] = useState(null);
  const [isJoining, setIsJoining] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const isFinished = useRef(false);

  const { control, errors, fields, append, remove, replace, move, getValues, handleSubmit, trigger } = useDraftForm(draft.values);
  const values = useWatch({ control });
  const { title, startDate, budget, currency, copied } = values;
  usePageMeta({ title });

  const isChanged = () => JSON.stringify([getValues(), days]) !== JSON.stringify([draft.values, draft.days]) || Boolean(draft.values.isChanged);

  const finish = () => {
    isFinished.current = true;
    clearCopiedTrip(tripId);
  };
  const { upload, isSaving, savedTripId, forgetSavedTrip } = useUploadCopiedTrip(tripId, { onUploaded: finish });

  const keep = useRef(null);
  keep.current = () => {
    // Signing out, or saving it from another tab, takes it off this browser: it is not brought back.
    if (isFinished.current || !readCopiedTrip(tripId)) return;
    if (isChanged()) saveCopiedTrip(tripId, { values: { ...getValues(), isChanged: true }, days });
  };
  useEffect(() => {
    const timer = setTimeout(() => keep.current(), DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [values, days]);
  // Leaving the page does not wait for it.
  useEffect(() => {
    const keepNow = () => keep.current();
    window.addEventListener("pagehide", keepNow);
    return () => {
      window.removeEventListener("pagehide", keepNow);
      keepNow();
    };
  }, []);

  const uploadDraft = (options) => upload({ body: copiedTripBody(getValues(), days), isChanged: isChanged(), ...options });

  const onError = (errs) => {
    const [field] = Object.keys(errs);
    if (Object.values(DRAFT_DETAILS).includes(field)) setDetail(field);
    toast.error(translateApiError(t, firstErrorMessage(errs[field]), t("itinerary.fixStepBeforeSaving")));
  };

  const save = handleSubmit(() => {
    if (isAuthenticated) return uploadDraft();
    keep.current();
    rememberToSave(tripId);
    setIsJoining(true);
    return undefined;
  }, onError);

  // Back with the account they were asked for: what they wanted was to save it.
  useEffect(() => {
    if (isAuthenticated && takeToSave(tripId)) save();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arriving with an account: save is a new function on every render
  }, [isAuthenticated, tripId]);

  const stopJoining = () => {
    forgetToSave();
    setIsJoining(false);
  };
  const closeDetail = async () => {
    if (await trigger(detail)) setDetail(null);
  };
  const discard = () => {
    finish();
    navigate(`/itinerary/${tripId}`, { replace: true });
  };

  const amount = parseDecimalInput(budget);
  const budgetText = amount ? formatBudgetAmount(amount, currency, i18n.language) : null;

  return (
    <section className="plan-trip-page trip-draft section__container">
      <PageHeader
        title={title}
        subtitle={copied.authorName ? t("tripDraft.copiedFrom", { name: copied.authorName }) : t("tripDraft.yours")}
        backTo={`/itinerary/${tripId}`}
      />
      <Notice kind="warning"><strong>{t("tripDraft.hereOnly")}</strong> {t("tripDraft.saveIt")}</Notice>
      <div className="trip-draft__details">
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setDetail(DRAFT_DETAILS.TITLE)}>{t("tripDraft.changeName")}</button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setDetail(DRAFT_DETAILS.DATES)}>
          {startDate ? formatTripDates(startDate, lastDayOf(startDate, days.length), i18n.language) : t("tripDraft.chooseDates")}
        </button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setDetail(DRAFT_DETAILS.BUDGET)}>
          {budgetText ? t("tripDraft.budgetOf", { amount: budgetText }) : t("tripDraft.addBudget")}
        </button>
      </div>

      <form className="form__container form__container--with-side" onSubmit={save} noValidate>
        <div className="plan-trip-page__days">
          <PlacesForm
            control={control} errors={errors}
            fields={fields} append={append} remove={remove} replace={replace} move={move}
            destination={values.destination}
            days={days} setDays={setDays}
            isPublic={false} tripDays={days.length}
            withAI={false}
          />
        </div>
        {!isPhone && <StopsMap control={control} />}
        <div className="plan-trip-page__footer">
          <button type="submit" className="btn btn--primary" disabled={isSaving} aria-busy={isSaving}>
            {t(isSaving ? "common.saving" : "tripDraft.save")}
          </button>
        </div>
      </form>
      <button type="button" className="btn btn--link trip-draft__discard" onClick={() => setIsDiscarding(true)} disabled={isSaving}>
        {t("tripDraft.discard")}
      </button>

      {detail && <DraftDetailsSheet detail={detail} control={control} errors={errors} onDone={closeDetail} />}
      {isJoining && (
        <JoinSheet title={t("tripDraft.joinTitle")} text={t("tripDraft.joinText")} note={t("tripDraft.joinNote")} onClose={stopJoining}>
          <TripPreview
            itinerary={{ title, hasPhoto: Boolean(copied.coverUrl), photoUrl: copied.coverUrl }}
            caption={t("tripDraft.joinYours")}
            detail={[t("itineraryForm.dayCount", { count: days.length }), budgetText].filter(Boolean).join(" · ")}
          />
        </JoinSheet>
      )}
      <Modal
        isOpen={isDiscarding}
        onClose={() => setIsDiscarding(false)}
        onConfirm={discard}
        title={t("tripDraft.discardTitle")}
        description={t("tripDraft.discardText")}
        confirmText={t("tripDraft.discard")}
        type="danger"
      />
      <Modal
        isOpen={Boolean(savedTripId)}
        onClose={forgetSavedTrip}
        onConfirm={() => { forgetSavedTrip(); uploadDraft({ replacesSaved: true }); }}
        title={t("tripDraft.alreadySavedTitle")}
        description={t("tripDraft.alreadySavedText")}
        confirmText={t("tripDraft.replaceSaved")}
      >
        <Link to={`/itinerary/${savedTripId}`} className="btn btn--link">{t("tripDraft.openSaved")}</Link>
      </Modal>
    </section>
  );
};

const useDraftForm = (defaultValues) => {
  const { control, handleSubmit, trigger, getValues, formState: { errors } } = useForm({
    resolver: zodResolver(copiedTripSchema),
    defaultValues,
  });
  const places = useFieldArray({ control, name: "places" });
  return { control, errors, handleSubmit, trigger, getValues, ...places };
};

export default TripDraft;
