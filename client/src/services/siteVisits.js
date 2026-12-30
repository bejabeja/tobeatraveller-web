import { authFetch } from "@tobeatraveller/shared";
import { parseError } from "../utils/parseError";

export const getSiteVisits = async () => {
  const response = await authFetch(`${import.meta.env.VITE_API_URL}/site-visits`);
  if (!response.ok) await parseError(response, "Failed to get the visits");
  return response.json();
};
