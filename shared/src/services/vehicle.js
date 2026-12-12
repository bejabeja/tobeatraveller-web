import { getApiUrl } from "../utils/apiConfig";
import { authFetch } from "../utils/authFetch";
import { localCalendarDay } from "../utils/nextTrip";
import { parseError } from "../utils/parseError";

const baseUrl = () => `${getApiUrl()}/vehicle`;

const jsonRequest = async (path, options, errorMessage) => {
    const response = await authFetch(`${baseUrl()}${path}`, {
        headers: { "Content-Type": "application/json" },
        ...options,
    });
    if (!response.ok) await parseError(response, errorMessage);
    return response.status === 204 ? null : response.json();
};

// { vehicle (null until filled in), currentKm, reminders (each with status, daysLeft, kmLeft) },
// worked out on the person's own day, not the server's.
export const getVehicle = () =>
    jsonRequest(`?today=${localCalendarDay()}`, { method: "GET" }, "Failed to get the vehicle");

export const saveVehicleProfile = (profile) =>
    jsonRequest("", { method: "PUT", body: JSON.stringify(profile) }, "Failed to save the vehicle");

export const createMaintenanceReminder = (reminder) =>
    jsonRequest("/reminders", { method: "POST", body: JSON.stringify(reminder) }, "Failed to add the reminder");

export const updateMaintenanceReminder = (id, reminder) =>
    jsonRequest(`/reminders/${id}`, { method: "PUT", body: JSON.stringify(reminder) }, "Failed to save the reminder");

// Done today where the person is, at the odometer as best known, unless `done` says otherwise.
// A one-off comes back as { deleted: true }.
export const completeMaintenanceReminder = (id, done = {}) =>
    jsonRequest(`/reminders/${id}/done`, {
        method: "POST", body: JSON.stringify({ doneOn: localCalendarDay(), ...done }),
    }, "Failed to mark the reminder as done");

export const deleteMaintenanceReminder = (id) =>
    jsonRequest(`/reminders/${id}`, { method: "DELETE" }, "Failed to delete the reminder");
