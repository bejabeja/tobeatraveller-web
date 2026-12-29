import { AuthError } from '../errors/AuthError.js';
import { NotFoundError } from '../errors/NotFoundError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { loginSchema, signupSchema, forgotPasswordSchema, passwordResetLinkSchema, resetPasswordSchema, verifyEmailSchema, changeUnverifiedEmailSchema } from '../utils/schemasValidation.js';
import { getRequestContext } from '../utils/requestContext.js';

export class AuthController {
    constructor(userService, authService, emailVerificationService) {
        this.userService = userService;
        this.authService = authService;
        this.emailVerificationService = emailVerificationService;
    }

    async create(req, res, next) {
        const result = signupSchema.safeParse(req.body);
        if (!result.success) {
            const firstError = result.error.issues[0];
            const message = firstError?.message || "Signup validation failed";
            return next(new ValidationError(message));
        }
        try {
            await this.userService.create(result.data, getRequestContext(req));
            return res.status(201).json({ message: "User created successfully" });
        } catch (error) {
            next(error);
        }
    }

    async login(req, res, next) {
        const result = loginSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Login validation failed"));
        }
        let user;
        try {
            const { email, password } = result.data;
            user = await this.authService.login({ email, password }, getRequestContext(req));
        } catch (error) {
            // Only a wrong email or password answers "invalid credentials"; an outage
            // must not look like one.
            if (error instanceof AuthError || error instanceof NotFoundError) {
                return next(new AuthError("Invalid credentials"));
            }
            return next(error);
        }
        // Apart: the session not being saved is a failure on our side, not a wrong password.
        try {
            const { accessToken, refreshToken } = await this.authService.openSession(user);
            this.authService.setAuthCookies(res, accessToken, refreshToken);
            return res.status(200).json({ user, accessToken, refreshToken });
        } catch (error) {
            next(error);
        }
    }

    // The app sends its refresh token in the body; the web's is in a cookie it cannot read,
    // and its new one goes back the same way, never in the answer a script could read.
    async refresh(req, res, next) {
        const bodyRefreshToken = req.body?.refreshToken;
        const refreshToken = bodyRefreshToken ?? req.cookies.refresh_token;
        // No session to renew is what a 401 says: the web asks on any 401, signed in or not,
        // and anything else would be taken for a renewal that failed and could be tried again.
        if (!refreshToken) {
            return next(new AuthError("Unauthorized: No session"));
        }
        const fromCookie = !bodyRefreshToken;
        try {
            const session = await this.authService.refreshSession(refreshToken, { rotate: fromCookie });
            if (!fromCookie) return res.status(200).json({ accessToken: session.accessToken });
            // The web does not need it, and a script on the page that asked for a renewal
            // could take it away: it only goes in the cookie.
            this.authService.setAuthCookies(res, session.accessToken, session.refreshToken);
            return res.status(200).json({});
        } catch (error) {
            // Only a session that is over: a failure on our side (the database for a moment)
            // must not take the cookies of a session that is still good.
            if (fromCookie && error instanceof AuthError) this.authService.clearAuthCookies(res);
            next(error);
        }
    }

    async logout(req, res, next) {
        try {
            await this.authService.closeSession(req.body?.refreshToken ?? req.cookies.refresh_token);
            this.authService.clearAuthCookies(res);
            return res.status(200).json({ message: "Logged out successfully" });
        } catch (error) {
            next(error);
        }
    }

    async forgotPassword(req, res, next) {
        const result = forgotPasswordSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError("validation.emailInvalid"));
        }
        try {
            await this.authService.forgotPassword(result.data.email, getRequestContext(req));
            // Always return 200, do not reveal whether the email exists
            return res.status(200).json({ message: "If an account with that email exists, a reset link has been sent." });
        } catch (error) {
            next(error);
        }
    }

    async checkPasswordResetLink(req, res, next) {
        const result = passwordResetLinkSchema.safeParse(req.body);
        if (!result.success) return next(new ValidationError("Invalid token"));
        try {
            return res.status(200).json({ email: await this.authService.emailOfPasswordResetLink(result.data.token) });
        } catch (error) {
            next(error);
        }
    }

    async resetPassword(req, res, next) {
        const result = resetPasswordSchema.safeParse(req.body);
        if (!result.success) {
            const firstError = result.error.issues[0];
            return next(new ValidationError(
                firstError?.path?.[0] === "newPassword" ? firstError.message : "Invalid token or password too short"
            ));
        }
        try {
            const user = await this.authService.resetPassword(result.data.token, result.data.newPassword, getRequestContext(req));
            const { accessToken, refreshToken } = await this.authService.openSession(user);
            this.authService.setAuthCookies(res, accessToken, refreshToken);
            return res.status(200).json({ user });
        } catch (error) {
            next(error);
        }
    }

    async verifyEmail(req, res, next) {
        const result = verifyEmailSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError("Invalid token"));
        }
        try {
            await this.emailVerificationService.verify(result.data.token, getRequestContext(req));
            return res.status(200).json({ message: "Email confirmed" });
        } catch (error) {
            next(error);
        }
    }

    async changeUnverifiedEmail(req, res, next) {
        const result = changeUnverifiedEmailSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Validation failed"));
        }
        try {
            await this.emailVerificationService.changeUnverifiedEmail(
                req.user.id, result.data.currentPassword, result.data.email, getRequestContext(req)
            );
            return res.status(200).json({ message: "Email updated" });
        } catch (error) {
            next(error);
        }
    }

    async purgeExpired(req, res, next) {
        try {
            const [{ sessions, passwordResetLinks, rateLimitCounters }, emailVerificationLinks] = await Promise.all([
                this.authService.purgeExpired(),
                this.emailVerificationService.purgeExpiredLinks(),
            ]);
            return res.status(200).json({ sessions, passwordResetLinks, rateLimitCounters, emailVerificationLinks });
        } catch (error) {
            next(error);
        }
    }

    async resendVerification(req, res, next) {
        try {
            const { alreadyVerified } = await this.emailVerificationService.sendVerification(req.user.id);
            return res.status(200).json({ alreadyVerified });
        } catch (error) {
            next(error);
        }
    }
}
