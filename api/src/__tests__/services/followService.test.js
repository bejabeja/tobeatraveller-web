import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '../../errors/ForbiddenError.js';
import { FollowService } from '../../services/followService.js';

describe('FollowService.followUser()', () => {
    let userRepository;
    let followRepository;
    let badgeService;
    let service;

    beforeEach(() => {
        userRepository = { getUserById: vi.fn().mockResolvedValue({ id: 'user-2' }) };
        followRepository = { isFollowing: vi.fn().mockResolvedValue(false), createFollow: vi.fn().mockResolvedValue(true) };
        badgeService = { evaluateUserInBackground: vi.fn() };
        service = new FollowService(userRepository, followRepository, null, badgeService);
    });

    it('checks badges for the user who gained a follower, not the one following', async () => {
        await service.followUser('user-1', 'user-2');

        expect(badgeService.evaluateUserInBackground).toHaveBeenCalledWith('user-2');
        expect(badgeService.evaluateUserInBackground).not.toHaveBeenCalledWith('user-1');
    });

    it('does not let someone follow a person they are blocked with, in either direction', async () => {
        const blocksRepository = { isBlockedEitherWay: vi.fn().mockResolvedValue(true) };
        service = new FollowService(userRepository, followRepository, null, badgeService, blocksRepository);

        await expect(service.followUser('user-1', 'user-2')).rejects.toBeInstanceOf(ForbiddenError);

        expect(blocksRepository.isBlockedEitherWay).toHaveBeenCalledWith('user-1', 'user-2');
        expect(followRepository.createFollow).not.toHaveBeenCalled();
    });

    // Regression: a double click sent two requests, both passed the check, and the second hit the
    // unique constraint (500) after the first had already notified.
    it('answers a conflict, and notifies nobody, when another request created the follow first', async () => {
        const notificationsService = { createNotification: vi.fn().mockResolvedValue() };
        followRepository.createFollow.mockResolvedValue(false);
        service = new FollowService(userRepository, followRepository, notificationsService, badgeService);

        await expect(service.followUser('user-1', 'user-2')).rejects.toMatchObject({ statusCode: 409 });
        expect(notificationsService.createNotification).not.toHaveBeenCalled();
        expect(badgeService.evaluateUserInBackground).not.toHaveBeenCalled();
    });

    it('does not check badges when the follow is rejected', async () => {
        followRepository.isFollowing.mockResolvedValue(true);

        await expect(service.followUser('user-1', 'user-2')).rejects.toThrow('Already following this user');
        expect(badgeService.evaluateUserInBackground).not.toHaveBeenCalled();
    });
});

describe('FollowService follower lists', () => {
    const makeUser = () => ({
        toPublicDTO: () => ({ id: 'user-3', username: 'walker' }),
        toDTO: () => ({ id: 'user-3', username: 'walker', email: 'walker@example.com', referralCode: 'ABC123' }),
    });

    // Regression: these lists went to any signed-in user with each person's email and referral code.
    it('lists followers and following without private fields', async () => {
        const userRepository = { getUserById: vi.fn().mockResolvedValue({ id: 'user-2' }) };
        const followRepository = { getFollowers: vi.fn().mockResolvedValue([makeUser()]), getFollowing: vi.fn().mockResolvedValue([makeUser()]) };
        const service = new FollowService(userRepository, followRepository, null, null);

        const followers = await service.getFollowers('user-2');
        const following = await service.getFollowing('user-2');

        expect(followers).toEqual([{ id: 'user-3', username: 'walker' }]);
        expect(following).toEqual([{ id: 'user-3', username: 'walker' }]);
    });
});
