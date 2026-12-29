import { NotFoundError } from '../errors/NotFoundError.js';
import { finishAfterResponse } from '../utils/afterResponse.js';
import { logger } from '../utils/logger.js';

const NOTIFICATION_TYPE_PREFERENCE_KEY = {
    comment: 'notifyOnComment',
    comment_reply: 'notifyOnComment',
    like: 'notifyOnLike',
    follow: 'notifyOnFollow',
    friend_stamp: 'notifyOnFriendStamps',
    trip_packing: 'notifyOnTripReminders',
    maintenance_due: 'notifyOnMaintenance',
};

// Followers are told a few at a time, not to exhaust the database connection
// pool for a user with many of them.
const FOLLOWER_NOTIFICATION_BATCH_SIZE = 20;

// Types whose notifications fold into one row per 24h window still push on
// every event when each event matters on its own (every comment is new
// content); for the rest only the first event of the window pushes, so a
// popular trip doesn't buzz its owner's phone once per like. A maintenance reminder is only sent
// when something new is due, and the daily job can run twice within one window.
const PUSH_ON_EVERY_EVENT_TYPES = new Set(['comment', 'comment_reply', 'maintenance_due']);

// Notifications about the user's own progress, where the recipient is also
// the "actor", instead of someone else acting on their content.
const SELF_NOTIFICATION_TYPES = new Set(['badge_earned', 'country_stamp', 'recap_ready', 'trip_packing', 'maintenance_due']);

export class NotificationsService {
    constructor(notificationsRepository, pushNotificationsService = null) {
        this.notificationsRepository = notificationsRepository;
        this.pushNotificationsService = pushNotificationsService;
    }

    // `remainingCount` only goes into the push (a trip reminder's things
    // still to pack); the notification itself doesn't keep it.
    // Returns whether a notification row was actually created, so a caller
    // for whom the notice itself is the point (not a fire-and-forget side
    // effect, e.g. UserService.sendAdminNotice) can tell delivery from a
    // silent no-op (self-notification, muted preference, or a write failure
    // swallowed by the repository) and surface that instead of reporting
    // success. Existing fire-and-forget callers just ignore the return value.
    createNotification(notification) {
        return finishAfterResponse(this._create(notification));
    }

    async _create({ userId, actorId, type, itineraryId, commentId, badgeId, countryCode, remainingCount, message }) {
        if (userId === actorId && !SELF_NOTIFICATION_TYPES.has(type)) return false;

        const preferences = await this.notificationsRepository.getPreferences(userId);
        const preferenceKey = NOTIFICATION_TYPE_PREFERENCE_KEY[type];
        if (preferenceKey && !preferences[preferenceKey]) return false;

        const created = await this.notificationsRepository.create({ userId, actorId, type, itineraryId, commentId, badgeId, countryCode, message });
        if (!created) return false;

        if (this._shouldPush(preferences, type, created)) {
            // Callers fire this with .catch(() => {}), so a push failure would
            // otherwise vanish without a trace.
            await this.pushNotificationsService
                .sendNotificationPush({ userId, actorId, type, itineraryId, commentId, badgeId, countryCode, remainingCount, message })
                .catch(err => logger.error('[push] failed to send notification push:', err));
        }
        return true;
    }

    // Each follower goes through createNotification like any other notice,
    // so their preferences, grouping and push settings all apply.
    async notifyFollowers({ actorId, type, badgeId, countryCode }) {
        const followerIds = await this.notificationsRepository.findFollowerIds(actorId);
        for (let start = 0; start < followerIds.length; start += FOLLOWER_NOTIFICATION_BATCH_SIZE) {
            const batch = followerIds.slice(start, start + FOLLOWER_NOTIFICATION_BATCH_SIZE);
            await Promise.all(batch.map(userId => this
                .createNotification({ userId, actorId, type, badgeId, countryCode })
                .catch(err => logger.error(`[notifications] failed to notify follower ${userId}:`, err))));
        }
    }

    _shouldPush(preferences, type, { grouped }) {
        if (!this.pushNotificationsService || !preferences.pushEnabled) return false;
        return !grouped || PUSH_ON_EVERY_EVENT_TYPES.has(type);
    }

    async getPreferences(userId) {
        return this.notificationsRepository.getPreferences(userId);
    }

    async updatePreferences(userId, preferences) {
        return this.notificationsRepository.upsertPreferences(userId, preferences);
    }

    async getNotifications(userId, page = 1, limit = 20) {
        const offset = (page - 1) * limit;
        const [notifications, totalCount] = await Promise.all([
            this.notificationsRepository.getByUserId(userId, limit, offset),
            this.notificationsRepository.getTotalCount(userId),
        ]);
        return {
            notifications,
            currentPage: page,
            totalCount,
            totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        };
    }

    async markAllAsRead(userId) {
        await this.notificationsRepository.markAllAsRead(userId);
    }

    async markAsRead(id, userId) {
        const found = await this.notificationsRepository.markAsRead(id, userId);
        if (!found) throw new NotFoundError('Notification not found');
    }

    async getUnreadCount(userId) {
        return this.notificationsRepository.getUnreadCount(userId);
    }
}
