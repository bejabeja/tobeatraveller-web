import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '../../errors/AuthError.js';
import { GoogleSignInService } from '../../services/googleSignInService.js';
import { AUDIT_EVENTS } from '../../utils/auditEvents.js';

const profile = { googleId: 'google-123', email: 'paula@gmail.com', name: 'Paula Smith', emailManagedByGoogle: true };
const context = { ip: '1.2.3.4', userAgent: 'test-agent' };
const accountFor = (fields) => ({
    id: 'user-1', username: 'paula', email: 'paula@gmail.com', language: 'es', emailVerifiedAt: new Date('2026-01-01'),
    toSimpleDTO: () => ({ id: 'user-1', username: 'paula' }),
    ...fields,
});

describe('GoogleSignInService.signIn', () => {
    let userRepository;
    let userService;
    let auditLogService;
    let emailService;
    let service;

    beforeEach(() => {
        userRepository = {
            findByGoogleId: vi.fn().mockResolvedValue(null),
            findByEmail: vi.fn().mockResolvedValue(null),
            linkGoogleAccount: vi.fn().mockResolvedValue(undefined),
        };
        userService = { createWithGoogle: vi.fn() };
        auditLogService = { log: vi.fn() };
        emailService = { sendGoogleLinked: vi.fn().mockResolvedValue(undefined) };
        service = new GoogleSignInService(userRepository, userService, auditLogService, emailService);
    });

    it('signs in the account that already signs in with that Google account', async () => {
        userRepository.findByGoogleId.mockResolvedValue(accountFor());

        const result = await service.signIn(profile, context);

        expect(result).toEqual({ user: { id: 'user-1', username: 'paula' } });
        expect(userRepository.linkGoogleAccount).not.toHaveBeenCalled();
        expect(auditLogService.log).toHaveBeenCalledWith(expect.objectContaining({
            actorId: 'user-1', action: AUDIT_EVENTS.LOGIN_SUCCESS, metadata: { method: 'google' }, ipAddress: '1.2.3.4',
        }));
    });

    it('links Google to the account with the same confirmed email, which keeps its password', async () => {
        userRepository.findByEmail.mockResolvedValue(accountFor());

        const result = await service.signIn(profile, context);

        expect(result.user).toEqual({ id: 'user-1', username: 'paula' });
        expect(userRepository.linkGoogleAccount).toHaveBeenCalledWith('user-1', 'google-123', { endOtherAccess: false });
        expect(auditLogService.log).toHaveBeenCalledWith(expect.objectContaining({
            actorId: 'user-1', action: AUDIT_EVENTS.GOOGLE_ACCOUNT_LINKED,
        }));
        expect(emailService.sendGoogleLinked).toHaveBeenCalledWith({
            username: 'paula', email: 'paula@gmail.com', passwordRemoved: false, language: 'es',
        });
    });

    // Regression guard: an address Google confirmed once can belong to someone else by now (the
    // domain sold on), who would open the account of whoever has it here.
    it('does not link an account by an address Google does not answer for', async () => {
        userRepository.findByEmail.mockResolvedValue(accountFor({ email: 'paula@example.com' }));

        const result = await service.signIn({ ...profile, email: 'paula@example.com', emailManagedByGoogle: false }, context);

        expect(result).toEqual({ emailInUse: true });
        expect(userRepository.linkGoogleAccount).not.toHaveBeenCalled();
        expect(emailService.sendGoogleLinked).not.toHaveBeenCalled();
    });

    // Regression guard: someone could make an account with another person's email and a password
    // of their own, and keep using it once the real owner signs in with Google.
    it('takes away the password and the sessions of an account whose email nobody had confirmed', async () => {
        userRepository.findByEmail.mockResolvedValue(accountFor({ emailVerifiedAt: null }));

        await service.signIn(profile, context);

        expect(userRepository.linkGoogleAccount).toHaveBeenCalledWith('user-1', 'google-123', { endOtherAccess: true });
        expect(emailService.sendGoogleLinked).toHaveBeenCalledWith(expect.objectContaining({ passwordRemoved: true }));
    });

    it('still signs in when the notice by email cannot be sent', async () => {
        userRepository.findByEmail.mockResolvedValue(accountFor());
        emailService.sendGoogleLinked.mockRejectedValue(new Error('mail down'));

        const result = await service.signIn(profile, context);

        expect(result.user).toEqual({ id: 'user-1', username: 'paula' });
    });

    it('asks for the rest of a new account when nobody has that email', async () => {
        const result = await service.signIn(profile, context);

        expect(result).toEqual({ newAccount: { googleId: 'google-123', email: 'paula@gmail.com', name: 'Paula Smith' } });
        expect(userRepository.linkGoogleAccount).not.toHaveBeenCalled();
        expect(auditLogService.log).not.toHaveBeenCalled();
    });
});

describe('GoogleSignInService.createAccount', () => {
    it('makes the account with what Google confirmed and what the person chose', async () => {
        const userService = { createWithGoogle: vi.fn().mockResolvedValue(accountFor()) };
        const service = new GoogleSignInService({}, userService, { log: vi.fn() });
        const pending = { googleId: 'google-123', email: 'paula@example.com', name: 'Paula', referralCode: 'friend' };
        const chosen = { username: 'paula', termsAccepted: true, ageConfirmed: true, language: 'es', campaign: { source: 'instagram' } };

        const user = await service.createAccount(pending, chosen, context);

        expect(user).toEqual({ id: 'user-1', username: 'paula' });
        expect(userService.createWithGoogle).toHaveBeenCalledWith({
            googleId: 'google-123', email: 'paula@example.com', username: 'paula', termsAccepted: true,
            referralCode: 'friend', language: 'es', campaign: { source: 'instagram' },
        }, context);
    });
});

describe('GoogleSignInService.confirmIdentity', () => {
    it('gives the account that signs in with that Google account, and keeps a record of it', async () => {
        const userRepository = { findByGoogleId: vi.fn().mockResolvedValue(accountFor()) };
        const auditLogService = { log: vi.fn() };
        const service = new GoogleSignInService(userRepository, {}, auditLogService);

        const userId = await service.confirmIdentity(profile, context);

        expect(userId).toBe('user-1');
        expect(auditLogService.log).toHaveBeenCalledWith(expect.objectContaining({
            actorId: 'user-1', action: AUDIT_EVENTS.GOOGLE_IDENTITY_CONFIRMED,
        }));
    });

    it('confirms nothing for a Google account no account signs in with', async () => {
        const service = new GoogleSignInService({ findByGoogleId: vi.fn().mockResolvedValue(null) }, {}, { log: vi.fn() });

        await expect(service.confirmIdentity(profile, context)).rejects.toThrow(AuthError);
    });
});
