// Keep in sync with shared/src/utils/constants/constants.js#aiPaceOptions (api/ has no
// dependency on shared/, so this mapping is duplicated by necessity, not oversight).
export const PLACES_PER_DAY_BY_PACE = {
    relaxed: 2,
    normal: 3,
    intense: 4,
};

export const DEFAULT_PACE = 'normal';
