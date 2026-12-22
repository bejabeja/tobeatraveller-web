// Visitors only see the stamps whose count is public, so "2 of 8" on someone
// else's passport and "0 of 14" on one's own read as two different passports.
// The "of" total is only for the owner, who can earn every stamp.
export const stampsLine = (t, earned, total, isOwner) => (isOwner
    ? t('passport.collected', { earned, total })
    : t('passport.stampsCount', { count: earned }));
