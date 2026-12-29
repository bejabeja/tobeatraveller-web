import { SUPPORTED_APP_LANGUAGES } from './constants/languages.js';
import { placeName } from './placeName.js';

// The experience editor has no description field: it writes "3-day trip to Lisbon" on its own. A trip
// whose description someone wrote (an official route) keeps it; the automatic one is written again
// on save, so it follows a change of days or destination. It may have been written in any language.
export const keptExperienceDescription = (savedDescription, { days, location }, t) => {
    if (!savedDescription) return null;
    const isAutomatic = SUPPORTED_APP_LANGUAGES.some((lng) =>
        [placeName(location, lng), location?.name].some((destination) =>
            t('createExperience.autoDescription', { count: days, destination, lng }) === savedDescription));
    return isAutomatic ? null : savedDescription;
};
