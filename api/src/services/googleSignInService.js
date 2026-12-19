import { AuthError } from '../errors/AuthError.js';
import { AUDIT_EVENTS } from '../utils/auditEvents.js';
import { logger } from '../utils/logger.js';

const GOOGLE_METHOD = { method: 'google' };

export class GoogleSignInService {
    constructor(userRepository, userService, auditLogService = null, emailService = null) {
        this.userRepository = userRepository;
        this.userService = userService;
        this.auditLogService = auditLogService;
        this.emailService = emailService;
    }

    // The account that signs in with this Google account, or the one with its email when Google
    // answers for that address. With neither, the account is made once they pick a username and
    // accept the terms. `emailInUse`: an account has the address, but Google cannot vouch for it
    // still being the same person's, so it is opened with its password.
    async signIn({ googleId, email, name, emailManagedByGoogle }, { ip, userAgent } = {}) {
        const linkedUser = await this.userRepository.findByGoogleId(googleId);
        if (linkedUser) return { user: this._signedIn(linkedUser, { ip, userAgent }) };

        const userWithEmail = await this.userRepository.findByEmail(email);
        if (!userWithEmail) return { newAccount: { googleId, email, name } };
        if (!emailManagedByGoogle) return { emailInUse: true };

        // Nobody proved that email was theirs when the account was made: whoever made it could
        // have used someone else's, so their password and sessions stop working.
        const endOtherAccess = !userWithEmail.emailVerifiedAt;
        await this.userRepository.linkGoogleAccount(userWithEmail.id, googleId, { endOtherAccess });
        this.auditLogService?.log({
            actorId: userWithEmail.id, actorUsername: userWithEmail.username, action: AUDIT_EVENTS.GOOGLE_ACCOUNT_LINKED,
            metadata: { endedOtherAccess: endOtherAccess }, ipAddress: ip, userAgent,
        });
        // Told by email: if it was not them, whoever has their Google account is now in.
        this.emailService?.sendGoogleLinked({
            username: userWithEmail.username, email: userWithEmail.email,
            passwordRemoved: endOtherAccess, language: userWithEmail.language,
        }).catch(err => logger.error('[email] google linked notice failed:', err));
        return { user: this._signedIn(userWithEmail, { ip, userAgent }) };
    }

    // Someone signed in proving it is them again, as the password does for an account that has one.
    async confirmIdentity({ googleId }, { ip, userAgent } = {}) {
        const user = await this.userRepository.findByGoogleId(googleId);
        if (!user) throw new AuthError('Google account not linked to any account');

        this.auditLogService?.log({
            actorId: user.id, actorUsername: user.username, action: AUDIT_EVENTS.GOOGLE_IDENTITY_CONFIRMED,
            ipAddress: ip, userAgent,
        });
        return user.id;
    }

    async createAccount({ googleId, email, referralCode }, { username, termsAccepted, language, campaign }, context = {}) {
        const user = await this.userService.createWithGoogle(
            { googleId, email, username, termsAccepted, referralCode, language, campaign }, context
        );
        return user.toSimpleDTO();
    }

    _signedIn(user, { ip, userAgent }) {
        this.auditLogService?.log({
            actorId: user.id, actorUsername: user.username, action: AUDIT_EVENTS.LOGIN_SUCCESS,
            metadata: GOOGLE_METHOD, ipAddress: ip, userAgent,
        });
        return user.toSimpleDTO();
    }
}
