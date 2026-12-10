import { getApiUrl } from '../utils/apiConfig';
import { authFetch } from '../utils/authFetch';
import { parseError } from '../utils/parseError';

const baseUrl = () => `${getApiUrl()}/feedback`;

export const sendFeedback = async ({ kind, message, page }) => {
    const response = await authFetch(baseUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, message: message.trim(), page: page || undefined }),
    });
    if (!response.ok) {
        await parseError(response, 'Failed to send the feedback');
    }
    return response.json();
};

// Team only: what people sent, newest first, with how many there are in all.
export const getFeedback = async ({ status, limit, offset = 0 }) => {
    const params = new URLSearchParams({ limit, offset });
    if (status) params.set('status', status);
    const response = await authFetch(`${baseUrl()}?${params.toString()}`);
    if (!response.ok) {
        await parseError(response, 'Failed to fetch feedback');
    }
    return response.json();
};

export const updateFeedbackStatus = async (feedbackId, status) => {
    const response = await authFetch(`${baseUrl()}/${feedbackId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
    });
    if (!response.ok) {
        await parseError(response, 'Failed to update the feedback');
    }
    return response.json();
};
