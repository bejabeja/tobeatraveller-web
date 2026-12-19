import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { IoAddOutline, IoCarOutline, IoCheckmarkOutline, IoPencilOutline, IoTrashOutline } from "react-icons/io5";
import {
  MAINTENANCE_KIND_EMOJI, describeMaintenanceDue, describeMaintenanceRepeat, formatCalendarDay, formatNumber, isNetworkError, maintenanceTitle, userFacingError,
} from "@tobeatraveller/shared";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";
import Modal from "../../components/modal/Modal";
import ToolEmptyState from "../../components/toolPage/ToolEmptyState";
import ToolHeader from "../../components/toolPage/ToolHeader";
import { usePageMeta } from "../../hooks/usePageMeta";
import {
  completeMaintenanceReminder, createMaintenanceReminder, deleteMaintenanceReminder, getVehicle, saveVehicleProfile, updateMaintenanceReminder,
} from "../../services/vehicle";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, vehicleCacheKey } from "../../utils/offlineCache";
import MaintenanceReminderForm from "./MaintenanceReminderForm";
import VehicleProfileForm from "./VehicleProfileForm";
import "./Vehicle.scss";

// The van's details and what it needs done, most urgent first. Without a connection the last
// copy is shown; changes need one, since the status of each reminder is worked out by the API.
const Vehicle = () => {
  const { t, i18n } = useTranslation();
  const v = (key, vars) => t(`vehicle.${key}`, vars);
  const language = i18n.resolvedLanguage;
  usePageMeta({ title: v("title") });
  const userId = useSelector(selectAuthUser)?.id;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showingCopy, setShowingCopy] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  // { reminder } to edit one, {} for a new one, null when closed.
  const [reminderForm, setReminderForm] = useState(null);
  const [deleting, setDeleting] = useState(null);

  // Like the other tools it keeps a copy, and says so when that copy is what is shown.
  const load = useCallback(async () => {
    if (!userId) return;
    setFailed(false);
    try {
      const fresh = await getVehicle();
      cacheSet(vehicleCacheKey(userId), fresh);
      setData(fresh);
      setShowingCopy(false);
    } catch (err) {
      const kept = isNetworkError(err) ? cacheGet(vehicleCacheKey(userId)) : null;
      if (kept) {
        setData(kept);
        setShowingCopy(true);
      } else {
        setFailed(true);
      }
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const tellFailure = (err) => toast.error(isNetworkError(err) ? v("needsConnection") : userFacingError(t, err, v("saveError")));

  // Every change is followed by a fresh read: the order and status depend on the odometer.
  const change = async (request, successMessage) => {
    try {
      await request();
      if (successMessage) toast.success(successMessage);
      await load();
      return true;
    } catch (err) {
      tellFailure(err);
      return false;
    }
  };

  const saveProfile = async (profile) => {
    if (await change(() => saveVehicleProfile(profile), v("profileSaved"))) setEditingProfile(false);
  };

  const saveReminder = async (fields) => {
    const reminder = reminderForm?.reminder;
    const request = reminder ? () => updateMaintenanceReminder(reminder.id, fields) : () => createMaintenanceReminder(fields);
    if (await change(request)) setReminderForm(null);
  };

  // Repeating by km, the next due needs the odometer: without one it is asked for first, or the
  // km part would be dropped (or, repeating only by km, there would be no next due at all).
  const needsKmFirst = (reminder) => reminder.intervalKm && data?.currentKm == null;

  const complete = (reminder) => {
    if (needsKmFirst(reminder)) {
      toast(t("validation.maintenanceDoneKmRequired"));
      setEditingProfile(true);
      return undefined;
    }
    return markDone(reminder);
  };

  const markDone = (reminder) => change(
    () => completeMaintenanceReminder(reminder.id),
    reminder.intervalMonths || reminder.intervalKm ? v("doneSaved") : v("doneOneOff"),
  );

  const remove = async () => {
    const reminder = deleting;
    setDeleting(null);
    await change(() => deleteMaintenanceReminder(reminder.id), v("deleted"));
  };

  if (failed && !data) {
    return (
      <section className="vehicle section__container">
        <ToolHeader title={v("title")} description={v("purpose")} />
        <p className="vehicle__error" role="alert">
          {v("loadError")}{" "}
          <button type="button" className="vehicle__retry" onClick={load}>{t("common.retry")}</button>
        </p>
      </section>
    );
  }

  const vehicle = data?.vehicle;
  const reminders = data?.reminders ?? [];
  const vehicleSummary = [
    vehicle?.vehicleType && t(`vehicle.types.${vehicle.vehicleType}`), vehicle?.make, vehicle?.model, vehicle?.year,
  ].filter(Boolean).join(" · ");

  return (
    <section className="vehicle section__container" aria-busy={!data}>
      <ToolHeader
        title={v("title")}
        description={v("purpose")}
        actionLabel={v("addReminder")}
        ActionIcon={IoAddOutline}
        onAction={data ? () => setReminderForm({}) : undefined}
      />

      {showingCopy && <p className="vehicle__copy-notice" role="status">{v("needsConnection")}</p>}

      {!data && (
        <div className="vehicle__loading" role="status" aria-label={t("common.loading")}>
          <div className="skeleton vehicle__card vehicle__skeleton-profile" />
          <div className="skeleton skeleton--text vehicle__skeleton-title" />
          <div className="skeleton vehicle__card vehicle__skeleton-reminder" />
          <div className="skeleton vehicle__card vehicle__skeleton-reminder" />
        </div>
      )}

      {data && (
        <>
          <section className="vehicle__card vehicle__profile" aria-labelledby="vehicle-profile-heading">
            <div className="vehicle__profile-main">
              <IoCarOutline className="vehicle__profile-icon" aria-hidden="true" />
              <div>
                <h2 id="vehicle-profile-heading" className="vehicle__profile-name">{vehicle?.name || v("profileTitle")}</h2>
                <p className="vehicle__profile-detail">{vehicleSummary || v("profileEmpty")}</p>
              </div>
            </div>
            <dl className="vehicle__facts">
              <div>
                <dt>{v("currentKmLabel")}</dt>
                <dd title={v("currentKmHint")}>{data.currentKm != null ? v("currentKm", { km: formatNumber(data.currentKm, language) }) : v("noKm")}</dd>
              </div>
              {vehicle?.fuelType && (
                <div>
                  <dt>{v("fuelType")}</dt>
                  <dd>{t(`vehicle.fuel.${vehicle.fuelType}`)}</dd>
                </div>
              )}
            </dl>
            <button type="button" className="btn btn--ghost vehicle__profile-edit" onClick={() => setEditingProfile(true)}>
              <IoPencilOutline aria-hidden="true" /> {vehicle ? v("editProfile") : v("addProfile")}
            </button>
          </section>

          <h2 className="vehicle__section-title">{v("remindersTitle")}</h2>
          {reminders.length === 0 ? (
            <ToolEmptyState Icon={IoCarOutline} text={v("emptyReminders")} actionLabel={v("addReminder")} onAction={() => setReminderForm({})} />
          ) : (
            <ul className="vehicle__reminders">
              {reminders.map((reminder) => {
                const repeat = describeMaintenanceRepeat(reminder, t, language);
                return (
                  <li key={reminder.id} className={`vehicle__reminder vehicle__reminder--${reminder.status}`}>
                    <span className="vehicle__reminder-emoji" aria-hidden="true">{MAINTENANCE_KIND_EMOJI[reminder.kind]}</span>
                    <div className="vehicle__reminder-text">
                      <p className="vehicle__reminder-title">
                        {maintenanceTitle(reminder, t)}
                        <span className={`vehicle__status vehicle__status--${reminder.status}`}>{t(`vehicle.status.${reminder.status}`)}</span>
                      </p>
                      <p className="vehicle__reminder-due">{describeMaintenanceDue(reminder, t, language)}</p>
                      {(repeat || reminder.lastDoneOn) && (
                        <p className="vehicle__reminder-meta">
                          {[repeat, reminder.lastDoneOn && v("lastDone", { date: formatCalendarDay(reminder.lastDoneOn, language, { day: "numeric", month: "short", year: "numeric" }) })]
                            .filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                    <button type="button" className="vehicle__done" onClick={() => complete(reminder)} aria-label={`${v("markDone")}: ${maintenanceTitle(reminder, t)}`}>
                      <IoCheckmarkOutline aria-hidden="true" /> {v("markDone")}
                    </button>
                    <TripActionsMenu
                      toggleClassName="vehicle__menu-btn"
                      label={`${t("common.moreOptions")}: ${maintenanceTitle(reminder, t)}`}
                      items={[
                        { key: "edit", label: t("common.edit"), Icon: IoPencilOutline, onSelect: () => setReminderForm({ reminder }) },
                        { key: "delete", label: t("common.delete"), Icon: IoTrashOutline, onSelect: () => setDeleting(reminder), danger: true },
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {editingProfile && <VehicleProfileForm vehicle={vehicle} onClose={() => setEditingProfile(false)} onSubmit={saveProfile} />}
      <Modal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title={v("deleteConfirm")}
        description={deleting ? v("deleteConfirmDesc", { title: maintenanceTitle(deleting, t) }) : ""}
        confirmText={t("common.delete")}
        type="danger"
      />
      {reminderForm && <MaintenanceReminderForm reminder={reminderForm.reminder} onClose={() => setReminderForm(null)} onSubmit={saveReminder} />}
    </section>
  );
};

export default Vehicle;
