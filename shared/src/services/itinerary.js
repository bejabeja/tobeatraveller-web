import { parseError } from "../utils/parseError";
import { getApiUrl } from "../utils/apiConfig";
import { authFetch } from "../utils/authFetch";

const baseUrl = () => `${getApiUrl()}/itineraries`;

export const getItineraryById = async (id) => {
    const response = await authFetch(`${baseUrl()}/${id}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) {
        await parseError(response, "Failed to fetch itinerary");
    }
    return response.json();
};

// The road that arrives at each place of a trip, as [lat, lon] points; null where there is none.
export const getItineraryRoads = async (id) => {
    const response = await authFetch(`${baseUrl()}/${id}/roads`);
    if (!response.ok) await parseError(response, "Failed to fetch the roads of the trip");
    const { roads } = await response.json();
    return roads;
};

export const createItinerary = async (formData) => {
    const response = await authFetch(`${baseUrl()}`, {
        method: "POST",
        body: formData,
    });
    if (!response.ok) {
        await parseError(response, "Failed to create itinerary");
    }
    return response.json();
};

export const cloneItinerary = async (id) => {
    const response = await authFetch(`${baseUrl()}/${id}/clone`, {
        method: "POST",
    });
    if (!response.ok) {
        await parseError(response, "Failed to clone itinerary");
    }
    return response.json();
};

export const deleteItinerary = async (id) => {
    const response = await authFetch(`${baseUrl()}/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) {
        await parseError(response, "Failed to delete itinerary");
    }
    return null;
};

// Only who can see the trip: the "Publish" button of a trip saved as private.
export const setItineraryVisibility = async (id, isPublic) => {
    const response = await authFetch(`${baseUrl()}/${id}/visibility`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic }),
    });
    if (!response.ok) {
        await parseError(response, "Failed to change who can see the itinerary");
    }
    return response.json();
};

export const updateItinerary = async (id, formData) => {
    const response = await authFetch(`${baseUrl()}/${id}`, {
        method: "PATCH",
        body: formData,
    });
    if (!response.ok) {
        await parseError(response, "Failed to update itinerary");
    }
    return response.json();
};