import { NotFoundError } from '../errors/NotFoundError.js';
import { AUDIT_EVENTS } from '../utils/auditEvents.js';
import { FEEDBACK_RETENTION_MONTHS } from '../utils/feedback.js';
import { signupDeviceFromUserAgent } from '../utils/signupDevice.js';

export class FeedbackService {
    constructor(feedbackRepository, auditLogService = null) {
        this.feedbackRepository = feedbackRepository;
        this.auditLogService = auditLogService;
    }

    // Only the kind of device is kept, worked out from the user agent, which is not stored.
    sendFeedback(author, { kind, message, page }, { userAgent } = {}) {
        return this.feedbackRepository.create({
            userId: author.id,
            kind,
            message,
            page,
            device: signupDeviceFromUserAgent(userAgent),
        });
    }

    listFeedback({ status, limit, offset }) {
        return this.feedbackRepository.findPage({ status, limit, offset });
    }

    async updateStatus(feedbackId, staff, { status }) {
        const feedback = await this.feedbackRepository.updateStatus(feedbackId, status);
        if (!feedback) {
            throw new NotFoundError('Feedback not found');
        }
        this.auditLogService?.log({
            actorId: staff.id,
            actorUsername: staff.username,
            action: AUDIT_EVENTS.FEEDBACK_STATUS_CHANGED,
            targetUserId: feedback.userId,
            targetUsername: feedback.username,
            metadata: { feedbackId, status },
        });
        return feedback;
    }

    async purgeExpired({ trigger = 'manual', actorUsername = null } = {}) {
        const deletedCount = await this.feedbackRepository.deleteOlderThan(FEEDBACK_RETENTION_MONTHS);
        this.auditLogService?.log({
            actorUsername,
            action: AUDIT_EVENTS.FEEDBACK_PURGED,
            metadata: { months: FEEDBACK_RETENTION_MONTHS, deletedCount, trigger },
        });
        return deletedCount;
    }
}
