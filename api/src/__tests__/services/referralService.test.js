import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../../config/config.js';
import { MONTHLY_REFERRAL_REWARD_LIMIT, ReferralService } from '../../services/referralService.js';

const makeUser = (overrides = {}) => ({
  id: 'user-1',
  username: 'jane',
  email: 'jane@example.com',
  referralCode: null,
  premiumUntil: null,
  isPremium() { return !!this.premiumUntil && new Date(this.premiumUntil) > new Date(); },
  isEmailUnconfirmed() { return false; },
  ...overrides,
});

describe('ReferralService', () => {
  let referralRepository;
  let userRepository;
  let service;

  beforeEach(() => {
    referralRepository = {
      createPending: vi.fn().mockResolvedValue(undefined),
      findPendingByReferredUserId: vi.fn(),
      markRewarded: vi.fn().mockResolvedValue(true),
      markPending: vi.fn().mockResolvedValue(undefined),
      findReadyToRewardReferredUserIds: vi.fn().mockResolvedValue([]),
      countRewardedInvitedInMonthOf: vi.fn().mockResolvedValue(0),
      getStats: vi.fn(),
      getInvitesByReferrerId: vi.fn(),
      findInviteOfReferredUser: vi.fn(),
      getPlatformStats: vi.fn(),
      getTopReferrers: vi.fn(),
    };
    userRepository = {
      getUserById: vi.fn(),
      findByReferralCode: vi.fn(),
      setReferralCodeIfUnset: vi.fn(),
      updatePremiumUntil: vi.fn().mockResolvedValue(undefined),
    };
    service = new ReferralService(referralRepository, userRepository);
  });

  describe('codeFromUsername()', () => {
    it('lowercases the username', () => {
      expect(service.codeFromUsername('JaneDoe')).toBe('janedoe');
    });

    it('trims surrounding whitespace', () => {
      expect(service.codeFromUsername('  jane  ')).toBe('jane');
    });
  });

  describe('getOrCreateReferralCode()', () => {
    it('returns the existing code without writing anything', async () => {
      userRepository.getUserById.mockResolvedValue(makeUser({ referralCode: 'existing-code' }));

      const code = await service.getOrCreateReferralCode('user-1');

      expect(code).toBe('existing-code');
      expect(userRepository.setReferralCodeIfUnset).not.toHaveBeenCalled();
    });

    it('derives a code from the username and persists it when the user has none yet', async () => {
      userRepository.getUserById.mockResolvedValue(makeUser({ username: 'JaneDoe', referralCode: null }));
      userRepository.setReferralCodeIfUnset.mockResolvedValue(makeUser({ referralCode: 'janedoe' }));

      const code = await service.getOrCreateReferralCode('user-1');

      expect(userRepository.setReferralCodeIfUnset).toHaveBeenCalledWith('user-1', 'janedoe');
      expect(code).toBe('janedoe');
    });

    it('re-reads the user when a concurrent request already set the code first', async () => {
      userRepository.getUserById
        .mockResolvedValueOnce(makeUser({ referralCode: null }))
        .mockResolvedValueOnce(makeUser({ referralCode: 'winner-code' }));
      userRepository.setReferralCodeIfUnset.mockResolvedValue(null);

      const code = await service.getOrCreateReferralCode('user-1');

      expect(code).toBe('winner-code');
    });
  });

  describe('getProgress()', () => {
    const AUGUST = new Date('2026-08-01T00:00:00.000Z');
    const makeInvite = (id, { day = 1, ...overrides } = {}) => ({
      id,
      status: 'pending',
      meetsRewardBar: false,
      createdAt: new Date(Date.UTC(2026, 7, day, 10)),
      inviteMonth: AUGUST,
      rewardedAt: null,
      referredUser: { id: `friend-${id}`, username: `friend${id}`, avatarUrl: null },
      ...overrides,
    });
    const statusOf = (progress, id) => progress.invites.find((invite) => invite.id === id).status;

    beforeEach(() => {
      referralRepository.getStats.mockResolvedValue({ invited: 2, rewarded: 0 });
      referralRepository.getInvitesByReferrerId.mockResolvedValue([]);
      referralRepository.findInviteOfReferredUser.mockResolvedValue(null);
    });

    // Regression: the month someone earns for joining with an invite was counted nowhere, so
    // their months earned left it out.
    it('adds to the months earned the one paid for joining with an invite', async () => {
      referralRepository.getStats.mockResolvedValue({ invited: 3, rewarded: 2 });
      referralRepository.findInviteOfReferredUser.mockResolvedValue({ status: 'rewarded', meetsRewardBar: true });

      const progress = await service.getProgress('user-1');

      expect(progress).toMatchObject({ rewarded: 2, monthsEarned: 3, monthsWaiting: 0, ownReward: 'rewarded' });
    });

    it('counts as earned the month for joining even when the inviter had reached the limit', async () => {
      referralRepository.findInviteOfReferredUser.mockResolvedValue({ status: 'capped', meetsRewardBar: true });

      const progress = await service.getProgress('user-1');

      expect(progress.monthsEarned).toBe(1);
      expect(progress.ownReward).toBe('rewarded');
    });

    it('counts the month for joining as waiting for the launch while billing is off', async () => {
      config.billingEnabled = false;
      referralRepository.getInvitesByReferrerId.mockResolvedValue([makeInvite('ready', { meetsRewardBar: true })]);
      referralRepository.findInviteOfReferredUser.mockResolvedValue({ status: 'pending', meetsRewardBar: true });

      const progress = await service.getProgress('user-1');

      expect(progress).toMatchObject({ waiting: 1, monthsWaiting: 2, monthsEarned: 0, ownReward: 'waiting' });
    });

    it('leaves out the month for joining until the person clears the bar', async () => {
      config.billingEnabled = false;
      referralRepository.findInviteOfReferredUser.mockResolvedValue({ status: 'pending', meetsRewardBar: false });

      const progress = await service.getProgress('user-1');

      expect(progress).toMatchObject({ monthsWaiting: 0, monthsEarned: 0, ownReward: 'pending' });
    });

    it('has no month for joining for someone who signed up without an invite', async () => {
      const progress = await service.getProgress('user-1');

      expect(progress.ownReward).toBeNull();
      expect(progress.monthsEarned).toBe(0);
    });

    afterEach(() => {
      config.billingEnabled = true;
    });

    // Regression: during the beta nothing is paid, so a friend who had confirmed their email and
    // shared a trip still read as waiting for both, and the months earned stayed at 0.
    it('counts as a month waiting for the launch the invite of a friend who already cleared the bar while billing is off', async () => {
      config.billingEnabled = false;
      referralRepository.getInvitesByReferrerId.mockResolvedValue([
        makeInvite('ready', { meetsRewardBar: true }),
        makeInvite('not-yet'),
      ]);

      const progress = await service.getProgress('user-1');

      expect(progress.waiting).toBe(1);
      expect(statusOf(progress, 'ready')).toBe('waiting');
      expect(statusOf(progress, 'not-yet')).toBe('pending');
    });

    it('shows as capped the newest invites past the monthly limit, as the launch will pay them', async () => {
      config.billingEnabled = false;
      const ready = Array.from({ length: MONTHLY_REFERRAL_REWARD_LIMIT + 1 }, (_, index) =>
        makeInvite(`ready-${index}`, { day: index + 1, meetsRewardBar: true }));
      referralRepository.getInvitesByReferrerId.mockResolvedValue([...ready].reverse());

      const progress = await service.getProgress('user-1');

      expect(progress.waiting).toBe(MONTHLY_REFERRAL_REWARD_LIMIT);
      expect(statusOf(progress, `ready-${MONTHLY_REFERRAL_REWARD_LIMIT}`)).toBe('capped');
      expect(statusOf(progress, 'ready-0')).toBe('waiting');
    });

    it('leaves each month only the room its paid invites did not use', async () => {
      config.billingEnabled = false;
      const paid = Array.from({ length: MONTHLY_REFERRAL_REWARD_LIMIT - 1 }, (_, index) =>
        makeInvite(`paid-${index}`, { day: index + 1, status: 'rewarded' }));
      referralRepository.getInvitesByReferrerId.mockResolvedValue([
        ...paid,
        makeInvite('first', { day: 20, meetsRewardBar: true }),
        makeInvite('second', { day: 21, meetsRewardBar: true }),
        makeInvite('september', {
          meetsRewardBar: true,
          createdAt: new Date(Date.UTC(2026, 8, 2, 10)),
          inviteMonth: new Date('2026-09-01T00:00:00.000Z'),
        }),
      ]);

      const progress = await service.getProgress('user-1');

      expect(statusOf(progress, 'first')).toBe('waiting');
      expect(statusOf(progress, 'second')).toBe('capped');
      expect(statusOf(progress, 'september')).toBe('waiting');
      expect(progress.waiting).toBe(2);
    });

    it('keeps the stored statuses and counts no month waiting once billing is on', async () => {
      referralRepository.getInvitesByReferrerId.mockResolvedValue([makeInvite('ready', { meetsRewardBar: true })]);

      const progress = await service.getProgress('user-1');

      expect(progress.waiting).toBe(0);
      expect(statusOf(progress, 'ready')).toBe('pending');
    });

    it('returns the counts of that person and the invites without what it only uses to decide', async () => {
      config.billingEnabled = false;
      referralRepository.getInvitesByReferrerId.mockResolvedValue([makeInvite('ready', { meetsRewardBar: true })]);

      const progress = await service.getProgress('user-1');

      expect(referralRepository.getStats).toHaveBeenCalledWith('user-1');
      expect(referralRepository.getInvitesByReferrerId).toHaveBeenCalledWith('user-1');
      expect(progress).toMatchObject({ invited: 2, rewarded: 0 });
      expect(progress.invites[0]).not.toHaveProperty('inviteMonth');
      expect(progress.invites[0]).not.toHaveProperty('meetsRewardBar');
    });
  });

  describe('getPlatformOverview()', () => {
    it('combines platform stats, top referrers and the capped-event count', async () => {
      const auditLogService = { log: vi.fn(), getFiltered: vi.fn().mockResolvedValue({ total: 4, entries: [] }) };
      const serviceWithAudit = new ReferralService(referralRepository, userRepository, auditLogService);
      referralRepository.getPlatformStats.mockResolvedValue({ totalReferrals: 20, totalRewarded: 12 });
      const topReferrers = [{ referrer: { id: 'user-2', username: 'bob' }, invited: 5, rewarded: 3 }];
      referralRepository.getTopReferrers.mockResolvedValue(topReferrers);

      const overview = await serviceWithAudit.getPlatformOverview();

      expect(referralRepository.getTopReferrers).toHaveBeenCalledWith(10);
      expect(auditLogService.getFiltered).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'referral_reward_capped' })
      );
      expect(overview).toEqual({
        totalReferrals: 20, totalRewarded: 12, topReferrers, cappedCount: 4,
      });
    });

    it('defaults cappedCount to 0 when no audit log service is wired', async () => {
      referralRepository.getPlatformStats.mockResolvedValue({ totalReferrals: 3, totalRewarded: 1 });
      referralRepository.getTopReferrers.mockResolvedValue([]);

      const overview = await service.getPlatformOverview();

      expect(overview.cappedCount).toBe(0);
    });
  });

  describe('changeCodeForUsername()', () => {
    it('makes the new username, lowercased, the invite code', async () => {
      userRepository.changeReferralCode = vi.fn().mockResolvedValue(undefined);

      await service.changeCodeForUsername('user-1', 'Jane_Vanlife');

      expect(userRepository.changeReferralCode).toHaveBeenCalledWith('user-1', 'jane_vanlife');
    });
  });

  describe('registerSignup()', () => {
    it('does nothing when no referral code is given', async () => {
      await service.registerSignup(undefined, 'new-user');

      expect(userRepository.findByReferralCode).not.toHaveBeenCalled();
      expect(referralRepository.createPending).not.toHaveBeenCalled();
    });

    it('does nothing when the referral code matches no user', async () => {
      userRepository.findByReferralCode.mockResolvedValue(null);

      await service.registerSignup('unknown-code', 'new-user');

      expect(referralRepository.createPending).not.toHaveBeenCalled();
    });

    it('does not let a user refer themselves', async () => {
      userRepository.findByReferralCode.mockResolvedValue(makeUser({ id: 'new-user' }));

      await service.registerSignup('own-code', 'new-user');

      expect(referralRepository.createPending).not.toHaveBeenCalled();
    });

    // Regression: a code typed by hand with capitals or spaces matched nobody.
    it('finds the referrer whatever the case or spaces the code was typed with', async () => {
      userRepository.findByReferralCode.mockResolvedValue(makeUser({ id: 'referrer-1' }));

      await service.registerSignup('  TBat ', 'new-user');

      expect(userRepository.findByReferralCode).toHaveBeenCalledWith('tbat');
    });

    it('creates a pending referral linking the referrer to the new user', async () => {
      userRepository.findByReferralCode.mockResolvedValue(makeUser({ id: 'referrer-1' }));

      await service.registerSignup('referrer-code', 'new-user');

      expect(referralRepository.createPending).toHaveBeenCalledWith('referrer-1', 'new-user');
    });
  });

  describe('settlePendingRewards()', () => {
    afterEach(() => {
      config.billingEnabled = true;
      vi.restoreAllMocks();
    });

    it('does not even look at the waiting invites while billing is off', async () => {
      config.billingEnabled = false;

      const result = await service.settlePendingRewards();

      expect(result).toEqual({ skipped: true, checked: 0, failed: 0, deferred: 0 });
      expect(referralRepository.findReadyToRewardReferredUserIds).not.toHaveBeenCalled();
    });

    it('pays the invites that waited for billing, referrer and invited person alike', async () => {
      referralRepository.findReadyToRewardReferredUserIds.mockResolvedValue(['new-user']);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({ id: 'ref-1', referrerId: 'user-1' });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));

      const result = await service.settlePendingRewards();

      expect(result).toEqual({ skipped: false, checked: 1, failed: 0, deferred: 0 });
      expect(referralRepository.markRewarded).toHaveBeenCalledWith('ref-1', { referrerCapped: false });
      expect(userRepository.updatePremiumUntil).toHaveBeenCalledTimes(2);
    });

    it('waits for the audit entry and the notices of each reward before answering, so a job that ends right after loses none', async () => {
      const finished = [];
      const slow = (name) => new Promise((resolve) => setTimeout(() => { finished.push(name); resolve(); }, 5));
      const auditLogService = { log: vi.fn(() => slow('audit')) };
      const notificationsService = { createNotification: vi.fn(() => slow('notice')) };
      const emailService = { sendReferralReward: vi.fn(() => slow('email')) };
      service = new ReferralService(referralRepository, userRepository, auditLogService, notificationsService, emailService);
      referralRepository.findReadyToRewardReferredUserIds.mockResolvedValue(['new-user']);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({ id: 'ref-1', referrerId: 'user-1' });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));

      await service.settlePendingRewards();

      expect(finished.sort()).toEqual(['audit', 'email', 'notice', 'notice']);
    });

    it('keeps a reward that is paid when its notice cannot be sent', async () => {
      const notificationsService = { createNotification: vi.fn().mockRejectedValue(new Error('push down')) };
      service = new ReferralService(referralRepository, userRepository, null, notificationsService);
      referralRepository.findReadyToRewardReferredUserIds.mockResolvedValue(['new-user']);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({ id: 'ref-1', referrerId: 'user-1' });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));

      await expect(service.settlePendingRewards()).resolves.toEqual({ skipped: false, checked: 1, failed: 0, deferred: 0 });
      expect(referralRepository.markPending).not.toHaveBeenCalled();
    });

    // Regression: on launch day every waiting invite was paid in the same month, so a referrer with
    // more than the monthly limit from the whole beta got only that many.
    it('pays each month of waiting invites up to its own limit, not the month they are paid in', async () => {
      const invites = {
        'friend-august': { id: 'ref-august', referrerId: 'user-1', createdAt: '2026-08-20T10:00:00.000Z' },
        'friend-september': { id: 'ref-september', referrerId: 'user-1', createdAt: '2026-09-03T10:00:00.000Z' },
      };
      referralRepository.findReadyToRewardReferredUserIds.mockResolvedValue(Object.keys(invites));
      referralRepository.findPendingByReferredUserId.mockImplementation(async (id) => invites[id]);
      referralRepository.countRewardedInvitedInMonthOf.mockImplementation(
        async (referrerId, invitedAt) => (invitedAt.startsWith('2026-08') ? MONTHLY_REFERRAL_REWARD_LIMIT : 0)
      );
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));

      await service.settlePendingRewards();

      expect(referralRepository.markRewarded).toHaveBeenCalledWith('ref-august', { referrerCapped: true });
      expect(referralRepository.markRewarded).toHaveBeenCalledWith('ref-september', { referrerCapped: false });
    });

    it('goes on with the rest when one invite fails, and says how many did', async () => {
      referralRepository.findReadyToRewardReferredUserIds.mockResolvedValue(['broken-user', 'new-user']);
      referralRepository.findPendingByReferredUserId.mockImplementation(async (id) => {
        if (id === 'broken-user') throw new Error('db down');
        return { id: 'ref-2', referrerId: 'user-1' };
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));

      const result = await service.settlePendingRewards();

      expect(result).toEqual({ skipped: false, checked: 2, failed: 1, deferred: 0 });
      expect(referralRepository.markRewarded).toHaveBeenCalledWith('ref-2', { referrerCapped: false });
    });

    // Regression: the job went through all two hundred in one run, long enough for the function to be
    // cut off between claiming an invite and paying it, which left it marked as paid and unpaid.
    it('stops starting new rewards once its time is up, and leaves the rest for the next run', async () => {
      const SECONDS = 1000;
      let clock = 0;
      vi.spyOn(Date, 'now').mockImplementation(() => clock);
      referralRepository.findReadyToRewardReferredUserIds.mockResolvedValue(['friend-1', 'friend-2', 'friend-3']);
      referralRepository.findPendingByReferredUserId.mockImplementation(async (id) => ({ id: `ref-${id}`, referrerId: 'user-1' }));
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));
      userRepository.updatePremiumUntil.mockImplementation(async () => { clock += 3 * SECONDS; });

      const result = await service.settlePendingRewards();

      expect(result).toEqual({ skipped: false, checked: 2, failed: 0, deferred: 1 });
      expect(referralRepository.markRewarded).not.toHaveBeenCalledWith('ref-friend-3', expect.anything());
    });
  });

  describe('rewardFirstItinerary()', () => {
    describe('while billing is off', () => {
      afterEach(() => {
        config.billingEnabled = true;
      });

      it('pays nothing and leaves the referral pending, to be settled once billing is on', async () => {
        config.billingEnabled = false;
        referralRepository.findPendingByReferredUserId.mockResolvedValue({ id: 'ref-1', referrerId: 'user-1' });

        await service.rewardFirstItinerary('new-user');

        expect(referralRepository.markRewarded).not.toHaveBeenCalled();
        expect(userRepository.updatePremiumUntil).not.toHaveBeenCalled();
      });
    });

    it('does nothing when there is no pending referral for this user', async () => {
      referralRepository.findPendingByReferredUserId.mockResolvedValue(null);

      await service.rewardFirstItinerary('new-user');

      expect(userRepository.updatePremiumUntil).not.toHaveBeenCalled();
      expect(referralRepository.markRewarded).not.toHaveBeenCalled();
    });

    describe('when the invited person has not confirmed their email', () => {
      const unverified = (id) => makeUser({ id, isEmailUnconfirmed: () => id === 'new-user' });

      beforeEach(() => {
        referralRepository.findPendingByReferredUserId.mockResolvedValue({
          id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
        });
        userRepository.getUserById.mockImplementation(async (id) => unverified(id));
      });

      it('grants nobody anything', async () => {
        await service.rewardFirstItinerary('new-user');

        expect(userRepository.updatePremiumUntil).not.toHaveBeenCalled();
      });

      // Regression-in-waiting: marking it rewarded here would lose the reward for good.
      it('leaves the referral pending, so it is paid once they confirm', async () => {
        await service.rewardFirstItinerary('new-user');

        expect(referralRepository.markRewarded).not.toHaveBeenCalled();
      });

      it('pays it on the next try, once the email is confirmed', async () => {
        await service.rewardFirstItinerary('new-user');
        userRepository.getUserById.mockImplementation(async (id) => makeUser({ id }));

        await service.rewardFirstItinerary('new-user');

        expect(referralRepository.markRewarded).toHaveBeenCalledWith('referral-1', { referrerCapped: false });
        expect(userRepository.updatePremiumUntil).toHaveBeenCalledTimes(2);
      });
    });

    // Regression: two triggers at once (a double-submitted verification, or verifying while
    // creating the first trip) both saw the referral pending and both paid 30 days to both.
    it('pays nothing when another request already took the referral', async () => {
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      referralRepository.markRewarded.mockResolvedValue(false);

      await service.rewardFirstItinerary('new-user');

      expect(userRepository.updatePremiumUntil).not.toHaveBeenCalled();
    });

    it('puts the referral back to pending when paying it fails, so it is tried again', async () => {
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));
      userRepository.updatePremiumUntil.mockRejectedValue(new Error('db down'));

      await expect(service.rewardFirstItinerary('new-user')).rejects.toThrow('db down');

      expect(referralRepository.markPending).toHaveBeenCalledWith('referral-1');
    });

    // Regression: both rewards were paid together, so if one failed the referral was reopened and the
    // retry paid the other one a second time.
    it('does not reopen the referral, and so does not pay the invited user twice, when only the referrer fails', async () => {
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));
      userRepository.updatePremiumUntil.mockImplementation(async (id) => {
        if (id === 'referrer-1') throw new Error('db down');
      });

      await expect(service.rewardFirstItinerary('new-user')).rejects.toThrow('db down');

      expect(userRepository.updatePremiumUntil).toHaveBeenCalledWith('new-user', expect.any(Date));
      expect(referralRepository.markPending).not.toHaveBeenCalled();
    });

    it('grants 30 days of premium to both the referrer and the referred user, from today', async () => {
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));

      await service.rewardFirstItinerary('new-user');

      const callFor = (userId) => userRepository.updatePremiumUntil.mock.calls.find(([id]) => id === userId);
      const referrerCall = callFor('referrer-1');
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      expect(callFor('new-user')).toBeDefined();
      expect(referrerCall[1].getTime()).toBeCloseTo(Date.now() + THIRTY_DAYS_MS, -3);
      expect(referralRepository.markRewarded).toHaveBeenCalledWith('referral-1', { referrerCapped: false });
    });

    it('extends an already-active premium instead of overwriting it with a shorter date', async () => {
      const farFuture = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days out
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) =>
        id === 'referrer-1' ? makeUser({ id, premiumUntil: farFuture }) : makeUser({ id, premiumUntil: null })
      );

      await service.rewardFirstItinerary('new-user');

      const referrerCall = userRepository.updatePremiumUntil.mock.calls.find(call => call[0] === 'referrer-1');
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      expect(referrerCall[1].getTime()).toBeCloseTo(farFuture.getTime() + THIRTY_DAYS_MS, -3);
    });

    it('logs a referral_reward_granted audit event', async () => {
      const auditLogService = { log: vi.fn() };
      const serviceWithAudit = new ReferralService(referralRepository, userRepository, auditLogService);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));

      await serviceWithAudit.rewardFirstItinerary('new-user');

      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'new-user',
          action: 'referral_reward_granted',
          targetUserId: 'referrer-1',
        })
      );
    });

    describe('monthly referrer cap', () => {
      let auditLogService;
      let notificationsService;
      let emailService;
      let serviceWithCap;
      const INVITED_AT = '2026-08-20T10:00:00.000Z';

      beforeEach(() => {
        auditLogService = { log: vi.fn() };
        notificationsService = { createNotification: vi.fn().mockResolvedValue(undefined) };
        emailService = { sendReferralReward: vi.fn().mockResolvedValue(undefined) };
        serviceWithCap = new ReferralService(referralRepository, userRepository, auditLogService, notificationsService, emailService);
        referralRepository.findPendingByReferredUserId.mockResolvedValue({
          id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user', createdAt: INVITED_AT,
        });
        userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));
      });

      it('still rewards, notifies and marks the referral rewarded when under the monthly limit', async () => {
        referralRepository.countRewardedInvitedInMonthOf.mockResolvedValue(MONTHLY_REFERRAL_REWARD_LIMIT - 1);

        await serviceWithCap.rewardFirstItinerary('new-user');

        expect(userRepository.updatePremiumUntil).toHaveBeenCalledWith('referrer-1', expect.any(Date));
        expect(referralRepository.markRewarded).toHaveBeenCalledWith('referral-1', { referrerCapped: false });
        expect(auditLogService.log).toHaveBeenCalledWith(expect.objectContaining({ action: 'referral_reward_granted' }));
      });

      it("does not grant the referrer's premium once they've hit the monthly cap", async () => {
        referralRepository.countRewardedInvitedInMonthOf.mockResolvedValue(MONTHLY_REFERRAL_REWARD_LIMIT);

        await serviceWithCap.rewardFirstItinerary('new-user');

        expect(userRepository.updatePremiumUntil).not.toHaveBeenCalledWith('referrer-1', expect.any(Date));
      });

      it("still grants the referred user's own reward when the referrer is capped, and records that the referrer got none", async () => {
        referralRepository.countRewardedInvitedInMonthOf.mockResolvedValue(MONTHLY_REFERRAL_REWARD_LIMIT);

        await serviceWithCap.rewardFirstItinerary('new-user');

        expect(userRepository.updatePremiumUntil).toHaveBeenCalledWith('new-user', expect.any(Date));
        expect(referralRepository.markRewarded).toHaveBeenCalledWith('referral-1', { referrerCapped: true });
      });

      it('logs referral_reward_capped instead of referral_reward_granted once capped', async () => {
        referralRepository.countRewardedInvitedInMonthOf.mockResolvedValue(MONTHLY_REFERRAL_REWARD_LIMIT);

        await serviceWithCap.rewardFirstItinerary('new-user');

        expect(auditLogService.log).toHaveBeenCalledWith(
          expect.objectContaining({ action: 'referral_reward_capped', targetUserId: 'referrer-1' })
        );
        expect(auditLogService.log).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'referral_reward_granted' }));
      });

      it('still notifies the referred user but not the referrer once capped, and sends no email', async () => {
        referralRepository.countRewardedInvitedInMonthOf.mockResolvedValue(MONTHLY_REFERRAL_REWARD_LIMIT);

        await serviceWithCap.rewardFirstItinerary('new-user', 'itin-1');

        expect(notificationsService.createNotification).toHaveBeenCalledWith({
          userId: 'new-user', actorId: 'referrer-1', type: 'referral_reward', itineraryId: 'itin-1',
        });
        expect(notificationsService.createNotification).not.toHaveBeenCalledWith(
          expect.objectContaining({ userId: 'referrer-1' })
        );
        expect(emailService.sendReferralReward).not.toHaveBeenCalled();
      });

      it("counts the referrer's rewarded invites of the month the invite was made", async () => {
        await serviceWithCap.rewardFirstItinerary('new-user');

        expect(referralRepository.countRewardedInvitedInMonthOf).toHaveBeenCalledWith('referrer-1', INVITED_AT);
      });
    });

    it('notifies both the referrer and the referred user, linking to the triggering itinerary', async () => {
      const notificationsService = { createNotification: vi.fn().mockResolvedValue(undefined) };
      const serviceWithNotifications = new ReferralService(referralRepository, userRepository, null, notificationsService);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));

      await serviceWithNotifications.rewardFirstItinerary('new-user', 'itin-1');

      expect(notificationsService.createNotification).toHaveBeenCalledWith({
        userId: 'referrer-1', actorId: 'new-user', type: 'referral_reward', itineraryId: 'itin-1',
      });
      expect(notificationsService.createNotification).toHaveBeenCalledWith({
        userId: 'new-user', actorId: 'referrer-1', type: 'referral_reward', itineraryId: 'itin-1',
      });
    });

    it('does not let a failing notification break the reward flow', async () => {
      const notificationsService = { createNotification: vi.fn().mockRejectedValue(new Error('down')) };
      const serviceWithNotifications = new ReferralService(referralRepository, userRepository, null, notificationsService);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));

      await expect(serviceWithNotifications.rewardFirstItinerary('new-user')).resolves.toBeUndefined();
    });

    it('writes to the referrer in their own language, not the referred user\'s', async () => {
      const emailService = { sendReferralReward: vi.fn().mockResolvedValue(undefined) };
      const serviceWithEmail = new ReferralService(referralRepository, userRepository, null, null, emailService);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) =>
        id === 'referrer-1'
          ? makeUser({ id, username: 'alice', email: 'alice@example.com', premiumUntil: null, language: 'es' })
          : makeUser({ id, username: 'bob', email: 'bob@example.com', premiumUntil: null, language: 'en' })
      );

      await serviceWithEmail.rewardFirstItinerary('new-user');

      expect(emailService.sendReferralReward).toHaveBeenCalledWith(expect.objectContaining({ email: 'alice@example.com', language: 'es' }));
    });

    it('emails only the referrer, using the referred user\'s username', async () => {
      const emailService = { sendReferralReward: vi.fn().mockResolvedValue(undefined) };
      const serviceWithEmail = new ReferralService(referralRepository, userRepository, null, null, emailService);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) =>
        id === 'referrer-1'
          ? makeUser({ id, username: 'alice', email: 'alice@example.com', premiumUntil: null })
          : makeUser({ id, username: 'bob', email: 'bob@example.com', premiumUntil: null })
      );

      await serviceWithEmail.rewardFirstItinerary('new-user');

      expect(emailService.sendReferralReward).toHaveBeenCalledWith({
        username: 'alice', email: 'alice@example.com', friendUsername: 'bob',
      });
      expect(emailService.sendReferralReward).toHaveBeenCalledTimes(1);
    });

    it('does not let a failing email break the reward flow', async () => {
      const emailService = { sendReferralReward: vi.fn().mockRejectedValue(new Error('brevo down')) };
      const serviceWithEmail = new ReferralService(referralRepository, userRepository, null, null, emailService);
      referralRepository.findPendingByReferredUserId.mockResolvedValue({
        id: 'referral-1', referrerId: 'referrer-1', referredUserId: 'new-user',
      });
      userRepository.getUserById.mockImplementation(async (id) => makeUser({ id, premiumUntil: null }));

      await expect(serviceWithEmail.rewardFirstItinerary('new-user')).resolves.toBeUndefined();
    });
  });
});
