const OWN_REWARD_NOTE_KEYS = {
    rewarded: 'referral.ownRewardIncluded',
    waiting: 'referral.ownRewardIncluded',
    pending: 'referral.ownRewardPending',
};

// The months a person has earned with invites, the ones they sent and the one for joining with
// an invite, so the web and the app show the same balance. During the beta nothing is paid yet:
// the months earned are the ones waiting for the launch.
export const getReferralBalance = (info, { betaWording }) => {
    const ownReward = info?.ownReward ?? null;
    return {
        visible: (info?.invited ?? 0) > 0 || ownReward !== null,
        months: (betaWording ? info?.monthsWaiting : info?.monthsEarned) ?? 0,
        labelKey: betaWording ? 'referral.statsWaiting' : 'referral.statsRewarded',
        noteKey: OWN_REWARD_NOTE_KEYS[ownReward] ?? null,
    };
};
