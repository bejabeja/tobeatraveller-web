import { getApiUrl } from '../utils/apiConfig';
import { authFetch } from '../utils/authFetch';
import { parseError } from '../utils/parseError';

export const getEmailPreviews = async (language) => {
    const response = await authFetch(`${getApiUrl()}/email-previews?${new URLSearchParams({ language })}`);
    if (!response.ok) await parseError(response, 'Failed to fetch the email previews');
    return response.json();
};
