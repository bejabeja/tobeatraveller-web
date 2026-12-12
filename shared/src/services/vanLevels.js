import { getApiUrl } from "../utils/apiConfig";
import { authFetch } from "../utils/authFetch";
import { parseError } from "../utils/parseError";

const baseUrl = () => `${getApiUrl()}/van-levels`;

// How full the water tank, the gas bottle and the leisure battery are, in percent (null: unknown).
export const getVanLevels = async () => {
    const response = await authFetch(baseUrl(), { method: "GET" });
    if (!response.ok) await parseError(response, "Failed to get van levels");
    return response.json();
};

// Only the levels given change: { water: 75 } leaves gas and battery as they were.
export const updateVanLevels = async (levels) => {
    const response = await authFetch(baseUrl(), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(levels),
    });
    if (!response.ok) await parseError(response, "Failed to save van levels");
    return response.json();
};
