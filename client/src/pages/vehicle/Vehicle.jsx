import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { IoAddOutline, IoChevronForward } from "react-icons/io5";
import {
  DEFAULT_TRIP_VEHICLE_TYPE, describeMaintenanceDue, formatNumber, isNetworkError, MAINTENANCE_STATUSES, maintenanceTitle, userFacingError,
} from "@tobeatraveller/shared";
import LoadError from "../../components/loadError/LoadError";
import Modal from "../../components/modal/Modal";
import Notice from "../../components/notice/Notice";
import ToolHeader from "../../components/toolPage/ToolHeader";
import { useIsPhone } from "../../hooks/useScreen";
import { useQuickAdd } from "../../hooks/useQuickAdd";
import { PUSH_STATUSES, useWebPush } from "../../hooks/useWebPush";
import { usePageMeta } from "../../hooks/usePageMeta";
import {
  completeMaintenanceReminder, createMaintenanceReminder, deleteMaintenanceReminder, getVehicle, saveVehicleProfile, updateMaintenanceReminder,
} from "../../services/vehicle";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, vehicleCacheKey } from "../../utils/offlineCache";
import MaintenanceReminderForm from "./MaintenanceReminderForm";
import PushInvite from "./PushInvite";
import VehicleProfileForm from "./VehicleProfileForm";
import { COMMON_KINDS } from "./vehicleFormFields";
import { getVehicleTypeIcon } from "../../assets/icons";
import "../../components/filters/FilterPill.scss";
import "./Vehicle.scss";

const OFFERABLE_PUSH_STATUSES = [PUSH_STATUSES.OFF, PUSH_STATUSES.NEEDS_INSTALL];

// The van's details and what it needs done, most urgent first. Without a connection the last
// copy is shown; changes need one, since the status of each reminder is worked out by the API.
const Vehicle = () => {
  const { t, i18n } = useTranslation();
  const isPhone = useIsPhone();
  const v = (key, vars) => t(`vehicle.${key}`, vars);
  const language = i18n.resolvedLanguage;
  usePageMeta({ title: v("title") });
  const userId = useSelector(selectAuthUser)?.id;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showingCopy, setShowingCopy] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  // { reminder } to edit one, { kind } for a new one of a kind, {} for any, null when closed.
  const [reminderForm, setReminderForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const push = useWebPush();
  // The kind of the reminder just added, the first one, while pushes are offered.
  const [offeringPushFor, setOfferingPushFor] = useState(null);
  useQuickAdd(() => setReminderForm({}));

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
    const isFirst = !reminder && data?.reminders.length === 0;
    if (!await change(request)) return;
    setReminderForm(null);
    if (isFirst && OFFERABLE_PUSH_STATUSES.includes(push.status)) setOfferingPushFor(fields.kind);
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

  // The form is left first: what follows may ask for the van's km or for a confirmation.
  const leaveFormAnd = (action) => () => {
    const { reminder } = reminderForm;
    setReminderForm(null);
    action(reminder);
  };

  if (failed && !data) {
    return (
      <section className="vehicle tool-page section__container">
        <ToolHeader title={v("title")} />
        <LoadError message={v("loadError")} onRetry={load} />
      </section>
    );
  }

  if (offeringPushFor) {
    return (
      <section className="vehicle tool-page section__container">
        <ToolHeader title={v("title")} />
        <PushInvite kind={offeringPushFor} status={push.status} turnOn={push.turnOn} onDone={() => setOfferingPushFor(null)} />
      </section>
    );
  }

  const vehicle = data?.vehicle;
  const reminders = data?.reminders ?? [];
  const hasReminders = reminders.length > 0;
  const VehicleIcon = getVehicleTypeIcon(vehicle?.vehicleType ?? DEFAULT_TRIP_VEHICLE_TYPE);
  const makeAndModel = [vehicle?.make, vehicle?.model].filter(Boolean).join(" ");
  const vehicleTitle = makeAndModel || vehicle?.name || v("profileTitle");
  const vehicleDetail = [
    makeAndModel && vehicle?.name,
    data?.currentKm != null ? v("currentKm", { km: formatNumber(data.currentKm, language) }) : v("noKm"),
  ].filter(Boolean).join(" · ");

  return (
    <section className="vehicle tool-page section__container" aria-busy={!data}>
      {showingCopy && <Notice kind="offline">{v("needsConnection")}</Notice>}
      <ToolHeader title={v("title")} />

      {!data ? (
        <div role="status" aria-label={t("common.loading")}>
          <div className="skeleton vehicle__skeleton-profile" />
          <div className="skeleton vehicle__skeleton-reminders" />
        </div>
      ) : (
        <div className="tool-columns">
          {vehicle ? (
            <div className="tool-columns__side">
              <section className="vehicle__profile" aria-labelledby="vehicle-profile-heading">
                <span className="vehicle__profile-icon" aria-hidden="true"><VehicleIcon /></span>
                <div className="vehicle__profile-text">
                  <h2 id="vehicle-profile-heading" className="vehicle__profile-name">{vehicleTitle}</h2>
                  <p className="vehicle__profile-detail">{vehicleDetail}</p>
                </div>
                <button type="button" className="btn btn--link" onClick={() => setEditingProfile(true)} aria-label={v("editProfile")}>{t("common.edit")}</button>
              </section>
            </div>
          ) : (
            <div className="tool-columns__main">
              <section className="vehicle__invite" aria-labelledby="vehicle-profile-heading">
                <span className="vehicle__invite-icon" aria-hidden="true"><VehicleIcon /></span>
                <h2 id="vehicle-profile-heading" className="vehicle__invite-title">{v("emptyTitle")}</h2>
                <p>{v("emptyText")}</p>
                <button type="button" className="btn btn--primary" onClick={() => setEditingProfile(true)}>{v("addProfile")}</button>
              </section>
            </div>
          )}

          <div className={vehicle ? "tool-columns__main" : "tool-columns__side"}>
            <section className={`vehicle__reminders${vehicle ? "" : " vehicle__reminders--offer"}`} aria-labelledby="vehicle-reminders-heading">
              <div className="vehicle__reminders-header">
                <h2 id="vehicle-reminders-heading" className="vehicle__reminders-title">{v("remindersTitle")}</h2>
                {hasReminders && (
                  <button type="button" className="btn btn--secondary" onClick={() => setReminderForm({})} aria-label={v("addReminder")}>
                    <IoAddOutline aria-hidden="true" /> {v(isPhone ? "addShort" : "addReminder")}
                  </button>
                )}
              </div>

              {hasReminders ? (
                <>
                  <ul className="vehicle__rows" data-private>
                    {reminders.map((reminder) => (
                      <li key={reminder.id}>
                        <button
                          type="button"
                          className={`vehicle__reminder${reminder.status === MAINTENANCE_STATUSES.OK ? "" : " vehicle__reminder--urgent"}`}
                          onClick={() => setReminderForm({ reminder })}
                        >
                          <span className="vehicle__reminder-dot" aria-hidden="true" />
                          <span className="vehicle__reminder-text">
                            <span className="vehicle__reminder-title">{maintenanceTitle(reminder, t)}</span>
                            <span className="vehicle__reminder-due">{describeMaintenanceDue(reminder, t, language)}</span>
                          </span>
                          <IoChevronForward aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="vehicle__note">{v("remindersNote")}</p>
                </>
              ) : (
                <>
                  <p className="vehicle__note">{v("chooseReminders")}</p>
                  <div className="vehicle__kinds">
                    {COMMON_KINDS.map((kind) => (
                      <button key={kind} type="button" className="filter-chip" onClick={() => setReminderForm({ kind })}>
                        <IoAddOutline aria-hidden="true" /> {t(`vehicle.kind.${kind}`)}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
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
      {reminderForm && (
        <MaintenanceReminderForm
          reminder={reminderForm.reminder}
          initialKind={reminderForm.kind}
          onClose={() => setReminderForm(null)}
          onSubmit={saveReminder}
          onDone={leaveFormAnd(complete)}
          onDelete={leaveFormAnd(setDeleting)}
        />
      )}
    </section>
  );
};

export default Vehicle;
