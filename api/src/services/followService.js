import { ConflictError } from "../errors/ConflictError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { NotFoundError } from "../errors/NotFoundError.js";

export class FollowService {
    constructor(userRepository, followRepository, notificationsService = null, badgeService = null, blocksRepository = null) {
        this.userRepository = userRepository;
        this.followRepository = followRepository;
        this.notificationsService = notificationsService;
        this.badgeService = badgeService;
        this.blocksRepository = blocksRepository;
    }

    async followUser(followerId, followedId) {
        if (followerId === followedId) {
            throw new ConflictError("You cannot follow yourself");
        }

        const followedUserExist = await this.userRepository.getUserById(followedId);
        if (!followedUserExist) {
            throw new NotFoundError("User to follow not found");
        }

        if (await this.blocksRepository?.isBlockedEitherWay(followerId, followedId)) {
            throw new ForbiddenError("validation.blockedCannotFollow");
        }

        const alreadyFollowing = await this.followRepository.isFollowing(followerId, followedId);
        if (alreadyFollowing) {
            throw new ConflictError("Already following this user");
        }

        const created = await this.followRepository.createFollow(followerId, followedId);
        if (!created) {
            throw new ConflictError("Already following this user");
        }

        this.notificationsService?.createNotification({
            userId: followedId, actorId: followerId, type: 'follow'
        }).catch(() => {});
        this.badgeService?.evaluateUserInBackground(followedId);
    }

    async unfollowUser(followerId, followedId) {
        const followedUser = await this.userRepository.getUserById(followedId);
        if (!followedUser) {
            throw new NotFoundError("User to unfollow not found");
        }

        await this.followRepository.deleteFollow(followerId, followedId);
    }

    async getFollowers(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (!user) {
            throw new NotFoundError("User not found");
        }
        const followers = await this.followRepository.getFollowers(userId);
        return followers.map(user => user.toPublicDTO());
    }

    async getFollowing(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (!user) {
            throw new NotFoundError("User not found");
        }
        const following = await this.followRepository.getFollowing(userId);
        return following.map(user => user.toPublicDTO());
    }
}