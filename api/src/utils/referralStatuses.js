export const REFERRAL_STATUS = { PENDING: 'pending', REWARDED: 'rewarded', CAPPED: 'capped' };

// Never stored: how a pending invite that already cleared the bar reads while billing is off,
// a month earned that is paid when the plans launch.
export const INVITE_WAITING_FOR_LAUNCH = 'waiting';
