import crypto from 'crypto';
import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';
import { AUDIT_EVENTS } from '../utils/auditEvents.js';
import { assertCurrentPassword } from '../utils/currentPassword.js';
import { logger } from '../utils/logger.js';

const TOKEN_BYTES = 32;
const UNIQUE_VIOLATION_CODE = '23505';
const TOKEN_LIFETIME_MS = 48 * 60 * 60 * 1000;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export class EmailVerificationService {
    constructor(userRepository, emailVerificationRepository, emailService, auditLogService, itineraryRepository, referralService) {
        this.userRepository = userRepository;
        this.emailVerificationRepository = emailVerificationRepository;
        this.emailService = emailService;
        this.auditLogService = auditLogService;
        this.itineraryRepository = itineraryRepository;
        this.referralService = referralService;
    }

    // Only the hash is stored, so a copy of the table cannot confirm anyone.
    async issueToken(userId) {
        const token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
        await this.emailVerificationRepository.save({
            userId,
            tokenHash: hashToken(token),
            expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS),
        });
        return token;
    }

    // A link is otherwise only deleted when the same person asks for another.
    async purgeExpiredLinks() {
        return this.emailVerificationRepository.deleteExpired();
    }

    async sendVerification(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (!user) throw new NotFoundError('User not found');
        if (user.isEmailVerified()) return { alreadyVerified: true };

        const token = await this.issueToken(user.id);
        await this.emailService.sendVerifyEmail({ username: user.username, email: user.email, token, language: user.language });
        return { alreadyVerified: false };
    }

    // Only while the address has never been confirmed: a typo at signup would otherwise
    // keep the link going to the wrong inbox for good. Changing a confirmed address needs
    // the old one to agree, which is a different flow.
    async changeUnverifiedEmail(userId, currentPassword, newEmail, { ip, userAgent } = {}) {
        const user = await this.userRepository.getUserById(userId);
        if (!user) throw new NotFoundError('User not found');
        if (user.isEmailVerified()) throw new ConflictError('Email already confirmed', 'email');

        await assertCurrentPassword(user, currentPassword);

        const email = newEmail.trim().toLowerCase();
        const owner = await this.userRepository.findByEmail(email);
        if (owner && owner.id !== user.id) throw new ConflictError('Email already in use', 'email');

        if (!owner) {
            await this._saveUnverifiedEmail(user.id, email);
            this.auditLogService?.log({
                actorId: user.id, actorUsername: user.username, action: AUDIT_EVENTS.EMAIL_CHANGED,
                ipAddress: ip, userAgent,
            });
        }

        const token = await this.issueToken(user.id);
        await this.emailService.sendVerifyEmail({ username: user.username, email, token, language: user.language });
    }

    async _saveUnverifiedEmail(userId, email) {
        let saved;
        try {
            saved = await this.userRepository.updateUnverifiedEmail(userId, email);
        } catch (error) {
            // Another account took the address between the check and the update.
            if (error.code === UNIQUE_VIOLATION_CODE) throw new ConflictError('Email already in use', 'email');
            throw error;
        }
        // The guard is in the statement: it saves nothing once the address has been confirmed.
        if (!saved) throw new ConflictError('Email already confirmed', 'email');
    }

    async verify(token, { ip, userAgent } = {}) {
        const record = await this.emailVerificationRepository.findByTokenHash(hashToken(token));
        if (!record) throw new NotFoundError('Invalid or expired token');

        const claimed = await this.emailVerificationRepository.markAsUsed(record.id);
        if (!claimed) throw new NotFoundError('Invalid or expired token');

        const user = await this.userRepository.getUserById(record.user_id);
        await this.userRepository.markEmailVerified(record.user_id);

        this.auditLogService?.log({
            actorId: record.user_id, actorUsername: user?.username, action: AUDIT_EVENTS.EMAIL_VERIFIED,
            ipAddress: ip, userAgent,
        });

        this._rewardPendingReferral(record.user_id)
            .catch(err => logger.error('[referral] reward after verification failed:', err));
    }

    // The invite reward waits for a confirmed email (see ReferralService), so
    // someone who already shared their first trip before confirming gets it now.
    async _rewardPendingReferral(userId) {
        const total = await this.itineraryRepository.getTotalByUserId(userId);
        if (total > 0) await this.referralService.rewardFirstItinerary(userId);
    }
}
