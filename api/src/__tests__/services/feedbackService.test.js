import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { FeedbackService } from '../../services/feedbackService.js';
import { AUDIT_EVENTS } from '../../utils/auditEvents.js';
import { FEEDBACK_RETENTION_MONTHS, FEEDBACK_STATUSES } from '../../utils/feedback.js';
import { SIGNUP_DEVICES } from '../../utils/signupDevice.js';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const AUTHOR = { id: 'user-1', username: 'jane' };
const STAFF = { id: 'staff-1', username: 'ana' };

describe('FeedbackService', () => {
    let feedbackRepository;
    let auditLogService;
    let service;

    beforeEach(() => {
        feedbackRepository = {
            create: vi.fn(async (fields) => ({ id: 'feedback-1', ...fields })),
            findPage: vi.fn(async () => ({ feedback: [], totalCount: 0 })),
            updateStatus: vi.fn(),
            deleteOlderThan: vi.fn(async () => 4),
        };
        auditLogService = { log: vi.fn() };
        service = new FeedbackService(feedbackRepository, auditLogService);
    });

    describe('sendFeedback', () => {
        it('keeps only the kind of device, never the user agent itself', async () => {
            await service.sendFeedback(AUTHOR, { kind: 'bug', message: 'The map does not load', page: '/explore' }, { userAgent: IPHONE_SAFARI });

            expect(feedbackRepository.create).toHaveBeenCalledWith({
                userId: 'user-1', kind: 'bug', message: 'The map does not load', page: '/explore', device: SIGNUP_DEVICES.MOBILE_WEB,
            });
            expect(JSON.stringify(feedbackRepository.create.mock.calls[0][0])).not.toContain('Mozilla');
        });

        it('records an unknown device when the request says nothing about it', async () => {
            await service.sendFeedback(AUTHOR, { kind: 'wish', message: 'Dark mode please' });

            expect(feedbackRepository.create).toHaveBeenCalledWith(expect.objectContaining({ device: SIGNUP_DEVICES.UNKNOWN }));
        });
    });

    describe('updateStatus', () => {
        it('throws NotFoundError when the message does not exist', async () => {
            feedbackRepository.updateStatus.mockResolvedValue(null);

            await expect(service.updateStatus('missing', STAFF, { status: FEEDBACK_STATUSES.SEEN }))
                .rejects.toBeInstanceOf(NotFoundError);
            expect(auditLogService.log).not.toHaveBeenCalled();
        });

        it('records who from the team changed the status of whose message', async () => {
            feedbackRepository.updateStatus.mockResolvedValue({ id: 'feedback-1', userId: 'user-1', username: 'jane', status: FEEDBACK_STATUSES.DONE });

            await service.updateStatus('feedback-1', STAFF, { status: FEEDBACK_STATUSES.DONE });

            expect(feedbackRepository.updateStatus).toHaveBeenCalledWith('feedback-1', FEEDBACK_STATUSES.DONE);
            expect(auditLogService.log).toHaveBeenCalledWith({
                actorId: 'staff-1',
                actorUsername: 'ana',
                action: AUDIT_EVENTS.FEEDBACK_STATUS_CHANGED,
                targetUserId: 'user-1',
                targetUsername: 'jane',
                metadata: { feedbackId: 'feedback-1', status: FEEDBACK_STATUSES.DONE },
            });
        });
    });

    describe('purgeExpired', () => {
        it('deletes what is past the retention window and leaves a record of how much', async () => {
            const deletedCount = await service.purgeExpired({ trigger: 'scheduled', actorUsername: 'system-cron' });

            expect(deletedCount).toBe(4);
            expect(feedbackRepository.deleteOlderThan).toHaveBeenCalledWith(FEEDBACK_RETENTION_MONTHS);
            expect(auditLogService.log).toHaveBeenCalledWith({
                actorUsername: 'system-cron',
                action: AUDIT_EVENTS.FEEDBACK_PURGED,
                metadata: { months: FEEDBACK_RETENTION_MONTHS, deletedCount: 4, trigger: 'scheduled' },
            });
        });
    });
});
