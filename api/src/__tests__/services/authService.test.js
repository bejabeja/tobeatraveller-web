import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock external modules before importing the service
vi.mock('bcrypt', () => ({
    default: {
        compare: vi.fn(),
        hash: vi.fn().mockResolvedValue('hashed_new_password'),
    },
}));

vi.mock('jsonwebtoken', () => ({
    default: {
        sign: vi.fn(),
        verify: vi.fn(),
    },
}));

vi.mock('../../config/config.js', () => ({
    default: {
        jwtSecret: 'test-secret',
        jwtRefreshSecret: 'test-refresh-secret',
        nodeEnv: 'test',
    },
}));

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { AuthService } from '../../services/authService.js';
import { AuthError } from '../../errors/AuthError.js';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { AUDIT_EVENTS } from '../../utils/auditEvents.js';

const mockUser = {
    id: 'user-1',
    username: 'johndoe',
    password: 'hashed_password',
    toSimpleDTO: () => ({ id: 'user-1', username: 'johndoe', avatarUrl: 'https://...', role: 'user' }),
};

describe('AuthService', () => {
    let authService;
    let mockUserRepository;

    beforeEach(() => {
        vi.clearAllMocks();
        mockUserRepository = {
            findByEmail: vi.fn(),
            getUserById: vi.fn().mockResolvedValue(mockUser),
        };
        authService = new AuthService(mockUserRepository);
    });

    describe('login()', () => {
        // Regression guard: an account made with Google has no password, and checking one against
        // nothing threw, answering a wrong password with a server error.
        it('answers a wrong password for an account that only signs in with Google', async () => {
            mockUserRepository.findByEmail.mockResolvedValue({ ...mockUser, password: null });
            bcrypt.compare.mockResolvedValue(false);

            await expect(authService.login({ email: 'johndoe@example.com', password: 'anything' })).rejects.toBeInstanceOf(AuthError);
            expect(bcrypt.compare).not.toHaveBeenCalledWith('anything', null);
        });

        it('returns user DTO when credentials are valid', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            bcrypt.compare.mockResolvedValue(true);

            const result = await authService.login({ email: 'johndoe@example.com', password: 'correctpassword' });

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('johndoe@example.com');
            expect(bcrypt.compare).toHaveBeenCalledWith('correctpassword', 'hashed_password');
            expect(result).toEqual({ id: 'user-1', username: 'johndoe', avatarUrl: 'https://...', role: 'user' });
        });

        it('throws NotFoundError when user does not exist', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            await expect(authService.login({ email: 'unknown@example.com', password: 'pass' }))
                .rejects.toThrow(NotFoundError);
        });

        // Regression: an email with no account was answered before any password check, so how
        // long the answer took told whether the email had an account.
        it('checks a password even when the email has no account, so both take as long', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            await expect(authService.login({ email: 'unknown@example.com', password: 'pass' })).rejects.toThrow();

            expect(bcrypt.compare).toHaveBeenCalledWith('pass', expect.stringMatching(/^\$2[aby]\$10\$/));
        });

        it('throws AuthError when password is incorrect', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            bcrypt.compare.mockResolvedValue(false);

            await expect(authService.login({ email: 'johndoe@example.com', password: 'wrongpassword' }))
                .rejects.toThrow(AuthError);
        });

        it('logs a login_success event on valid credentials', async () => {
            const mockAuditLogService = { log: vi.fn() };
            authService = new AuthService(mockUserRepository, null, null, mockAuditLogService);
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            bcrypt.compare.mockResolvedValue(true);

            await authService.login({ email: 'johndoe@example.com', password: 'correctpassword' });

            expect(mockAuditLogService.log).toHaveBeenCalledWith({
                actorId: 'user-1', actorUsername: 'johndoe', action: AUDIT_EVENTS.LOGIN_SUCCESS,
            });
        });

        it('logs a login_failed event with the actor when the password is wrong', async () => {
            const mockAuditLogService = { log: vi.fn() };
            authService = new AuthService(mockUserRepository, null, null, mockAuditLogService);
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            bcrypt.compare.mockResolvedValue(false);

            await expect(authService.login({ email: 'johndoe@example.com', password: 'wrong' })).rejects.toThrow();

            expect(mockAuditLogService.log).toHaveBeenCalledWith({
                actorId: 'user-1', actorUsername: 'johndoe',
                action: AUDIT_EVENTS.LOGIN_FAILED, metadata: { reason: 'invalid_password' },
            });
        });

        it('logs a login_failed event with the attempted email when the account does not exist', async () => {
            const mockAuditLogService = { log: vi.fn() };
            authService = new AuthService(mockUserRepository, null, null, mockAuditLogService);
            mockUserRepository.findByEmail.mockResolvedValue(null);

            await expect(authService.login({ email: 'unknown@example.com', password: 'pass' })).rejects.toThrow();

            expect(mockAuditLogService.log).toHaveBeenCalledWith({
                action: AUDIT_EVENTS.LOGIN_FAILED, metadata: { email: 'unknown@example.com', reason: 'user_not_found' },
            });
        });

        it('forwards the caller\'s ip and user agent to the login_success log, for forensic traceability', async () => {
            const mockAuditLogService = { log: vi.fn() };
            authService = new AuthService(mockUserRepository, null, null, mockAuditLogService);
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            bcrypt.compare.mockResolvedValue(true);

            await authService.login(
                { email: 'johndoe@example.com', password: 'correctpassword' },
                { ip: '203.0.113.1', userAgent: 'Mozilla/5.0' }
            );

            expect(mockAuditLogService.log).toHaveBeenCalledWith(expect.objectContaining({
                ipAddress: '203.0.113.1', userAgent: 'Mozilla/5.0',
            }));
        });
    });

    describe('generateAccessToken()', () => {
        it('calls jwt.sign with correct arguments and returns token', () => {
            jwt.sign.mockReturnValue('access-token-xyz');

            const token = authService.generateAccessToken({ id: 'user-1', username: 'johndoe', role: 'user' });

            expect(jwt.sign).toHaveBeenCalledWith(
                { id: 'user-1', username: 'johndoe', role: 'user' },
                'test-secret',
                { expiresIn: '1h' }
            );
            expect(token).toBe('access-token-xyz');
        });
    });

    describe('openSession()', () => {
        it('saves a session that lasts seven days and gives a refresh token that names it', async () => {
            const authSessionRepository = { create: vi.fn() };
            authService = new AuthService(mockUserRepository, null, null, null, authSessionRepository);
            jwt.sign.mockImplementation((payload, secret) => (secret === 'test-refresh-secret' ? payload : 'access-token'));
            const before = Date.now();

            const { accessToken, refreshToken } = await authService.openSession({ id: 'user-1', username: 'johndoe', role: 'user' });

            const [session] = authSessionRepository.create.mock.calls[0];
            expect(session.userId).toBe('user-1');
            expect(session.expiresAt.getTime() - before).toBeGreaterThanOrEqual(7 * 24 * 60 * 60 * 1000 - 1000);
            expect(refreshToken).toEqual({
                id: 'user-1', sid: session.id, tid: session.tokenId, exp: Math.floor(session.expiresAt.getTime() / 1000),
            });
            expect(accessToken).toBe('access-token');
        });
    });

    describe('verifyAccessToken()', () => {
        it('returns the decoded payload when token is valid', () => {
            const payload = { id: 'user-1', username: 'johndoe' };
            jwt.verify.mockReturnValue(payload);

            const result = authService.verifyAccessToken('valid-token');

            expect(jwt.verify).toHaveBeenCalledWith('valid-token', 'test-secret');
            expect(result).toEqual(payload);
        });

        it('throws AuthError when token is invalid', () => {
            jwt.verify.mockImplementation(() => { throw new Error('invalid'); });

            expect(() => authService.verifyAccessToken('bad-token'))
                .toThrow(AuthError);
        });

        it('throws an error named TokenExpiredError when the token expired, so authenticate.js can detect it', () => {
            const expired = new Error('jwt expired');
            expired.name = 'TokenExpiredError';
            jwt.verify.mockImplementation(() => { throw expired; });

            try {
                authService.verifyAccessToken('expired-token');
                throw new Error('expected verifyAccessToken to throw');
            } catch (error) {
                expect(error).toBeInstanceOf(AuthError);
                expect(error.name).toBe('TokenExpiredError');
            }
        });
    });

    describe('refreshing a session', () => {
        const OPENED_AT = Date.parse('2026-10-01T10:00:00Z') / 1000;
        const payload = (overrides = {}) => ({ id: 'user-1', username: 'johndoe', role: 'user', iat: OPENED_AT, ...overrides });
        const accountWith = (sessionsValidFrom, overrides = {}) => ({ id: 'user-1', username: 'johndoe', role: 'user', sessionsValidFrom, ...overrides });

        beforeEach(() => {
            mockUserRepository.getUserById = vi.fn().mockResolvedValue(accountWith(null));
            jwt.sign.mockReturnValue('new-access-token');
        });

        describe('refreshSession()', () => {
            it('mints a new access token from a valid refresh token', async () => {
                jwt.verify.mockReturnValue(payload());

                const { accessToken: token } = await authService.refreshSession('valid-refresh-token');

                expect(jwt.verify).toHaveBeenCalledWith('valid-refresh-token', 'test-refresh-secret');
                expect(jwt.sign).toHaveBeenCalledWith(
                    { id: 'user-1', username: 'johndoe', role: 'user' },
                    'test-secret',
                    { expiresIn: '1h' }
                );
                expect(token).toBe('new-access-token');
            });

            it('keeps the role of an admin after a refresh', async () => {
                jwt.verify.mockReturnValue(payload({ role: 'admin' }));
                mockUserRepository.getUserById.mockResolvedValue(accountWith(null, { role: 'admin' }));

                await authService.refreshSession('valid-refresh-token');

                expect(jwt.sign).toHaveBeenCalledWith(
                    expect.objectContaining({ role: 'admin' }),
                    'test-secret',
                    { expiresIn: '1h' }
                );
            });

            // Regression: the role came from the refresh token, so an admin who was demoted went
            // on getting admin access tokens for the week the refresh token lasts.
            it('gives the role and name the account has now, not the ones in the refresh token', async () => {
                jwt.verify.mockReturnValue(payload({ role: 'admin', username: 'oldname' }));
                mockUserRepository.getUserById.mockResolvedValue(accountWith(null, { role: 'user', username: 'newname' }));

                await authService.refreshSession('valid-refresh-token');

                expect(jwt.sign).toHaveBeenCalledWith(
                    { id: 'user-1', username: 'newname', role: 'user' },
                    'test-secret',
                    { expiresIn: '1h' }
                );
            });

            it('throws AuthError when the refresh token is invalid or expired', async () => {
                jwt.verify.mockImplementation(() => { throw new Error('jwt expired'); });

                await expect(authService.refreshSession('bad-refresh-token')).rejects.toThrow(AuthError);
            });

            // Regression: a session opened with the old password went on renewing itself for a week after it was changed.
            it('refuses a session opened before the password was changed, and mints nothing', async () => {
                jwt.verify.mockReturnValue(payload());
                mockUserRepository.getUserById.mockResolvedValue(accountWith(new Date((OPENED_AT + 60) * 1000)));

                await expect(authService.refreshSession('old-session')).rejects.toThrow('Unauthorized: Session ended');
                expect(jwt.sign).not.toHaveBeenCalled();
            });

            it('keeps the session opened right after the change, even within the same second', async () => {
                jwt.verify.mockReturnValue(payload());
                mockUserRepository.getUserById.mockResolvedValue(accountWith(new Date(OPENED_AT * 1000)));

                await expect(authService.refreshSession('new-session')).resolves.toMatchObject({ accessToken: 'new-access-token' });
            });

            it('keeps a session opened after the change', async () => {
                jwt.verify.mockReturnValue(payload());
                mockUserRepository.getUserById.mockResolvedValue(accountWith(new Date((OPENED_AT - 3600) * 1000)));

                await expect(authService.refreshSession('later-session')).resolves.toMatchObject({ accessToken: 'new-access-token' });
            });

            it('keeps every session of an account whose password was never changed', async () => {
                jwt.verify.mockReturnValue(payload({ iat: 1 }));

                await expect(authService.refreshSession('any-session')).resolves.toMatchObject({ accessToken: 'new-access-token' });
            });

            it('refuses a session of an account that no longer exists', async () => {
                jwt.verify.mockReturnValue(payload());
                mockUserRepository.getUserById.mockResolvedValue(null);

                await expect(authService.refreshSession('ghost')).rejects.toThrow(AuthError);
                expect(jwt.sign).not.toHaveBeenCalled();
            });
        });

        // Regression: signing out only forgot the tokens on that device, so a copy of the
        // refresh token went on opening the account for the seven days it lasts.
        describe('a session that is kept', () => {
            const SESSION = {
                id: 'session-1', userId: 'user-1', tokenId: 'token-2', previousTokenId: 'token-1',
                rotatedAt: new Date(), expiresAt: new Date(Date.now() + 60 * 60 * 1000),
            };
            let authSessionRepository;

            beforeEach(() => {
                authSessionRepository = {
                    findById: vi.fn().mockResolvedValue(SESSION),
                    rotate: vi.fn().mockResolvedValue(true),
                    delete: vi.fn(),
                };
                authService = new AuthService(mockUserRepository, null, null, null, authSessionRepository);
                jwt.sign.mockImplementation((signed, secret) => (secret === 'test-refresh-secret' ? `refresh:${signed.tid}` : 'new-access-token'));
            });

            const withToken = (tokenId) => jwt.verify.mockReturnValue(payload({ sid: 'session-1', tid: tokenId }));

            it('renews with the current refresh token and leaves it as it is when not asked to rotate', async () => {
                withToken('token-2');

                await expect(authService.refreshSession('current')).resolves.toEqual({ accessToken: 'new-access-token', refreshToken: null });
                expect(authSessionRepository.rotate).not.toHaveBeenCalled();
            });

            it('swaps the refresh token for a new one when asked to', async () => {
                withToken('token-2');

                const { refreshToken } = await authService.refreshSession('current', { rotate: true });

                const [, replaced, newTokenId] = authSessionRepository.rotate.mock.calls[0];
                expect(replaced).toBe('token-2');
                expect(refreshToken).toBe(`refresh:${newTokenId}`);
            });

            it('gives the current one to a renewal that crossed with another and lost', async () => {
                withToken('token-2');
                authSessionRepository.rotate.mockResolvedValue(false);
                authSessionRepository.findById
                    .mockResolvedValueOnce(SESSION)
                    .mockResolvedValueOnce({ ...SESSION, tokenId: 'token-3', previousTokenId: 'token-2' });

                await expect(authService.refreshSession('current', { rotate: true })).resolves.toMatchObject({ refreshToken: 'refresh:token-3' });
            });

            it('gives the current one to the token it just replaced, for a renewal that crossed', async () => {
                withToken('token-1');

                await expect(authService.refreshSession('just-replaced')).resolves.toMatchObject({ refreshToken: 'refresh:token-2' });
                expect(authSessionRepository.delete).not.toHaveBeenCalled();
            });

            it('ends the session when a replaced refresh token comes back later, since someone has a copy', async () => {
                withToken('token-1');
                authSessionRepository.findById.mockResolvedValue({ ...SESSION, rotatedAt: new Date(Date.now() - 60 * 1000) });

                await expect(authService.refreshSession('copied')).rejects.toThrow('Unauthorized: Session ended');
                expect(authSessionRepository.delete).toHaveBeenCalledWith('session-1');
            });

            it('refuses a session that was closed', async () => {
                withToken('token-2');
                authSessionRepository.findById.mockResolvedValue(null);

                await expect(authService.refreshSession('closed')).rejects.toThrow('Unauthorized: Session ended');
                expect(jwt.sign).not.toHaveBeenCalled();
            });

            it('refuses a session that ran out', async () => {
                withToken('token-2');
                authSessionRepository.findById.mockResolvedValue({ ...SESSION, expiresAt: new Date(Date.now() - 1000) });

                await expect(authService.refreshSession('expired')).rejects.toThrow('Unauthorized: Session ended');
            });

            it('refuses a session of another account', async () => {
                withToken('token-2');
                authSessionRepository.findById.mockResolvedValue({ ...SESSION, userId: 'someone-else' });

                await expect(authService.refreshSession('mismatched')).rejects.toThrow('Unauthorized: Session ended');
            });

            it('closes the session of the refresh token it is given', async () => {
                jwt.verify.mockReturnValue(payload({ sid: 'session-1', tid: 'token-2' }));

                await authService.closeSession('current');

                expect(authSessionRepository.delete).toHaveBeenCalledWith('session-1');
            });

            it('closes nothing, and does not fail, with a refresh token that is not valid', async () => {
                jwt.verify.mockImplementation(() => { throw new Error('jwt malformed'); });

                await expect(authService.closeSession('garbage')).resolves.toBeUndefined();
                expect(authSessionRepository.delete).not.toHaveBeenCalled();
            });
        });
    });

    describe('purgeExpired()', () => {
        // Regression: a password link that expired was only deleted when the same person asked
        // for another one, so most of them were kept for good.
        it('deletes the expired sessions, the expired links to change the password and the expired rate limit counters', async () => {
            const authSessionRepository = { deleteExpired: vi.fn().mockResolvedValue(3) };
            const passwordResetRepository = { deleteExpired: vi.fn().mockResolvedValue(2) };
            const rateLimitRepository = { deleteExpired: vi.fn().mockResolvedValue(5) };
            authService = new AuthService(mockUserRepository, null, passwordResetRepository, null, authSessionRepository, rateLimitRepository);

            expect(await authService.purgeExpired()).toEqual({ sessions: 3, passwordResetLinks: 2, rateLimitCounters: 5 });
        });
    });

    describe('forgotPassword()', () => {
        let mockPasswordResetRepository;
        let mockAuditLogService;

        beforeEach(() => {
            mockPasswordResetRepository = { save: vi.fn() };
            mockAuditLogService = { log: vi.fn() };
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, mockAuditLogService);
        });

        it('logs a password_reset_requested event for a known account', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);

            await authService.forgotPassword('johndoe@example.com');

            expect(mockAuditLogService.log).toHaveBeenCalledWith({
                actorId: 'user-1', actorUsername: 'johndoe', action: AUDIT_EVENTS.PASSWORD_RESET_REQUESTED,
            });
        });

        it('sends the reset link in the language of the account', async () => {
            const emailService = { sendPasswordReset: vi.fn().mockResolvedValue(undefined) };
            authService = new AuthService(mockUserRepository, emailService, mockPasswordResetRepository, mockAuditLogService);
            mockUserRepository.findByEmail.mockResolvedValue({ ...mockUser, email: 'johndoe@example.com', language: 'es' });

            await authService.forgotPassword('johndoe@example.com');

            expect(emailService.sendPasswordReset).toHaveBeenCalledWith(expect.objectContaining({
                email: 'johndoe@example.com', language: 'es',
            }));
        });

        it('does not log (or reveal the account exists) when the email is unknown', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            await authService.forgotPassword('unknown@example.com');

            expect(mockAuditLogService.log).not.toHaveBeenCalled();
        });

        it('forwards the caller\'s ip and user agent to the log', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);

            await authService.forgotPassword('johndoe@example.com', { ip: '203.0.113.1', userAgent: 'Mozilla/5.0' });

            expect(mockAuditLogService.log).toHaveBeenCalledWith(expect.objectContaining({
                ipAddress: '203.0.113.1', userAgent: 'Mozilla/5.0',
            }));
        });
    });

    describe('emailOfPasswordResetLink()', () => {
        it('says whose password the link changes, without spending it', async () => {
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn(),
            };
            mockUserRepository.getUserById.mockResolvedValue({ ...mockUser, email: 'john@example.com' });
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, null);

            await expect(authService.emailOfPasswordResetLink('raw-token')).resolves.toBe('john@example.com');
            expect(mockPasswordResetRepository.markAsUsed).not.toHaveBeenCalled();
        });

        it('says nothing of a link that is spent or out of date', async () => {
            authService = new AuthService(mockUserRepository, null, { findByTokenHash: vi.fn().mockResolvedValue(null) }, null);

            await expect(authService.emailOfPasswordResetLink('raw-token')).rejects.toBeInstanceOf(NotFoundError);
        });
    });

    describe('resetPassword()', () => {
        it('gives back the account, to sign it in', async () => {
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(true),
            };
            mockUserRepository.updatePassword = vi.fn();
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, null);

            await expect(authService.resetPassword('raw-token', 'newpassword123')).resolves.toMatchObject({ id: 'user-1', username: 'johndoe' });
        });

        // Regression: the link was checked, the password changed, and only then the link marked
        // as used, so the same link opened twice at once could set the password twice.
        it('uses a link only once, even when it is opened twice at the same time', async () => {
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(false),
            };
            mockUserRepository.updatePassword = vi.fn();
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, null);

            await expect(authService.resetPassword('raw-token', 'newpassword123')).rejects.toThrow('Invalid or expired token');
            expect(mockUserRepository.updatePassword).not.toHaveBeenCalled();
        });

        it('takes the link for this reset before changing the password', async () => {
            const calls = [];
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn(async () => { calls.push('markAsUsed'); return true; }),
            };
            mockUserRepository.updatePassword = vi.fn(async () => { calls.push('updatePassword'); });
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, null);

            await authService.resetPassword('raw-token', 'newpassword123');

            expect(calls).toEqual(['markAsUsed', 'updatePassword']);
        });

        // The repository's updatePassword ends every open session in the same statement, so a reset
        // must go through it and nothing else.
        it('sets the new password through the one that also ends the open sessions', async () => {
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(true),
            };
            mockUserRepository.updatePassword = vi.fn();
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, null);

            await authService.resetPassword('raw-token', 'newpassword123');

            expect(mockUserRepository.updatePassword).toHaveBeenCalledWith('user-1', 'hashed_new_password');
        });

        it('logs a password_reset_completed event for the token\'s user', async () => {
            const mockAuditLogService = { log: vi.fn() };
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(true),
            };
            mockUserRepository.updatePassword = vi.fn();
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, mockAuditLogService);

            await authService.resetPassword('raw-token', 'newpassword123');

            expect(mockAuditLogService.log).toHaveBeenCalledWith({
                actorId: 'user-1', action: AUDIT_EVENTS.PASSWORD_RESET_COMPLETED,
            });
        });

        // Regression: only changing the password from the account sent the "your password was changed"
        // notice, so a reset (the way in for someone who got hold of the mailbox) went unannounced.
        it('tells the account owner by email that the password was changed', async () => {
            const mockEmailService = { sendPasswordChanged: vi.fn().mockResolvedValue(undefined) };
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(true),
            };
            mockUserRepository.updatePassword = vi.fn();
            mockUserRepository.getUserById = vi.fn().mockResolvedValue({ ...mockUser, email: 'john@example.com', language: 'es' });
            authService = new AuthService(mockUserRepository, mockEmailService, mockPasswordResetRepository, null);

            await authService.resetPassword('raw-token', 'newpassword123');

            expect(mockEmailService.sendPasswordChanged).toHaveBeenCalledWith({ username: 'johndoe', email: 'john@example.com', language: 'es' });
        });

        it('still resets the password when the notice cannot be sent', async () => {
            const mockEmailService = { sendPasswordChanged: vi.fn().mockRejectedValue(new Error('Brevo down')) };
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(true),
            };
            mockUserRepository.updatePassword = vi.fn();
            mockUserRepository.getUserById = vi.fn().mockResolvedValueOnce(mockUser).mockRejectedValue(new Error('db hiccup'));
            authService = new AuthService(mockUserRepository, mockEmailService, mockPasswordResetRepository, null);

            await expect(authService.resetPassword('raw-token', 'newpassword123')).resolves.toMatchObject({ id: 'user-1' });

            expect(mockPasswordResetRepository.markAsUsed).toHaveBeenCalledWith('reset-1');
        });

        it('forwards the caller\'s ip and user agent to the log', async () => {
            const mockAuditLogService = { log: vi.fn() };
            const mockPasswordResetRepository = {
                findByTokenHash: vi.fn().mockResolvedValue({ id: 'reset-1', user_id: 'user-1' }),
                markAsUsed: vi.fn().mockResolvedValue(true),
            };
            mockUserRepository.updatePassword = vi.fn();
            authService = new AuthService(mockUserRepository, null, mockPasswordResetRepository, mockAuditLogService);

            await authService.resetPassword('raw-token', 'newpassword123', { ip: '203.0.113.1', userAgent: 'Mozilla/5.0' });

            expect(mockAuditLogService.log).toHaveBeenCalledWith(expect.objectContaining({
                ipAddress: '203.0.113.1', userAgent: 'Mozilla/5.0',
            }));
        });
    });
});
