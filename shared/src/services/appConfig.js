import { getApiUrl } from '../utils/apiConfig';
import { parseError } from '../utils/parseError';

const APP_CONFIG_TIMEOUT_MS = 8000;

// AbortController and a timer, not AbortSignal.timeout: the mobile runtime does not have it.
export const fetchAppConfig = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), APP_CONFIG_TIMEOUT_MS);
    try {
        const response = await fetch(`${getApiUrl()}/config`, { signal: controller.signal });
        if (!response.ok) {
            await parseError(response, 'Failed to load the app settings');
        }
        return await response.json();
    } finally {
        clearTimeout(timeout);
    }
};
