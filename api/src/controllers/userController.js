import { ValidationError } from "../errors/ValidationError.js";
import { adminNoticeSchema, changePasswordSchema, confirmPasswordSchema, updateLanguageSchema, updateUserRoleSchema, updateUserSchema, updateUserTierSchema } from "../utils/schemasValidation.js";
import { getRequestContext } from "../utils/requestContext.js";
import { GOOGLE_IDENTITY_CONFIRMED_COOKIE, isIdentityConfirmedWithGoogle } from "../utils/googleSignInTokens.js";
import { pageNumberFrom, pageSizeFrom } from '../utils/pagination.js';
import { contentLanguageOf } from '../utils/contentLanguage.js';

const DEFAULT_USERS_PAGE_SIZE = 9;
const DEFAULT_ADMIN_USERS_PAGE_SIZE = 20;

const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5 MB

// Extracts "avatars/abc123" from a Cloudinary URL, null for non-Cloudinary URLs
function extractCloudinaryPublicId(url) {
    if (!url || !url.includes("res.cloudinary.com")) return null;
    const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[^.]+$/);
    return match ? match[1] : null;
}

export class UserController {
    constructor(userService, cloudinaryService, authService) {
        this.userService = userService;
        this.cloudinaryService = cloudinaryService;
        this.authService = authService;
    }

    async getAllUsers(req, res, next) {
        try {
            const users = await this.userService.getAllUsers();
            res.status(200).json(users);
        } catch (error) {
            next(error)
        }
    }

    async getUserMe(req, res, next) {
        const { id } = req.user;
        try {
            const user = await this.userService.getUserForAuth(id);
            res.status(200).json(user);
        } catch (error) {
            next(error);
        }
    }

    async updateUserMe(req, res, next) {
        const { id } = req.user;

        let rawBody;
        try {
            rawBody = req.body.user ? JSON.parse(req.body.user) : req.body;
        } catch {
            return next(new ValidationError("Invalid profile data"));
        }
        if (typeof rawBody !== "object" || rawBody === null) {
            return next(new ValidationError("Invalid profile data"));
        }
        const { removeAvatar, ...bodyForValidation } = rawBody;
        const validation = updateUserSchema.safeParse(bodyForValidation);
        if (!validation.success) {
            const firstError = validation.error.issues[0];
            return next(new ValidationError(firstError?.message || "Profile validation failed", firstError?.path?.[0]));
        }
        const validatedData = validation.data;

        let replacedPublicId = null;
        let uploadedPublicId = null;
        try {
            if (req.file) {
                if (req.file.size > MAX_AVATAR_SIZE) {
                    return next(new ValidationError("validation.imageTooLarge"));
                }
                const currentUser = await this.userService.getUserForAuth(id);
                replacedPublicId = extractCloudinaryPublicId(currentUser.avatarUrl);
                const result = await this.cloudinaryService.uploadImageFromBuffer(req.file.buffer, "avatars");
                uploadedPublicId = result.public_id;
                validatedData.avatarUrl = result.secure_url;
            } else if (removeAvatar) {
                const currentUser = await this.userService.getUserForAuth(id);
                replacedPublicId = extractCloudinaryPublicId(currentUser.avatarUrl);
                validatedData.avatarUrl = null;
            }

            const updatedUser = await this.userService.updateUser(id, validatedData, getRequestContext(req));
            // Only once the new avatar is saved: deleting first left the profile pointing at a
            // deleted image whenever the upload or the save failed.
            if (replacedPublicId) {
                await this.cloudinaryService.deleteImage(replacedPublicId).catch(() => {});
            }
            res.status(200).json(updatedUser);
        } catch (error) {
            if (uploadedPublicId) {
                await this.cloudinaryService.deleteImage(uploadedPublicId).catch(() => {});
            }
            next(error);
        }
    }

    async updateMyLanguage(req, res, next) {
        const result = updateLanguageSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Validation failed"));
        }
        try {
            await this.userService.updateLanguage(req.user.id, result.data.language);
            res.status(204).end();
        } catch (error) {
            next(error);
        }
    }

    async changePassword(req, res, next) {
        const result = changePasswordSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Validation failed"));
        }
        try {
            const { id } = req.user;
            const user = await this.userService.changePassword(
                id, result.data.currentPassword, result.data.newPassword, getRequestContext(req)
            );
            // The new password closed every session, this device's too: it gets a new one,
            // so changing the password does not sign out the person who is changing it.
            const { accessToken, refreshToken } = await this.authService.openSession(user);
            this.authService.setAuthCookies(res, accessToken, refreshToken);
            res.status(200).json({ message: "Password updated successfully", accessToken, refreshToken });
        } catch (error) {
            next(error);
        }
    }

    async getFeaturedUsers(req, res, next) {
        try {
            const users = await this.userService.getFeaturedUsers(req.user?.id);
            res.status(200).json(users);
        } catch (error) {
            next(error);
        }
    }

    async getUserById(req, res, next) {
        const { id } = req.params;
        try {
            const user = await this.userService.getUserById(id, req.user?.id);
            res.status(200).json(user);
        } catch (error) {
            next(error);
        }
    }

    async getUserByUsername(req, res, next) {
        const { username } = req.params;
        try {
            const user = await this.userService.getUserByUsername(username, req.user?.id);
            res.status(200).json(user);
        } catch (error) {
            next(error);
        }
    }

    async checkUsernameAvailable(req, res, next) {
        const { username } = req.query;
        try {
            const available = await this.userService.isUsernameAvailable(username, req.user?.id);
            res.status(200).json({ available });
        } catch (error) {
            next(error);
        }
    }

    // The password, or having just confirmed with Google that it is them (an account with no password).
    _identityProof(req) {
        if (isIdentityConfirmedWithGoogle(req.cookies?.[GOOGLE_IDENTITY_CONFIRMED_COOKIE], req.user.id)) {
            return { confirmedWithGoogle: true };
        }
        const result = confirmPasswordSchema.safeParse(req.body);
        if (!result.success) return { error: new ValidationError(result.error.issues[0]?.message || "Validation failed") };
        return { currentPassword: result.data.currentPassword, confirmedWithGoogle: false };
    }

    async exportMyData(req, res, next) {
        const { error, currentPassword, confirmedWithGoogle } = this._identityProof(req);
        if (error) return next(error);
        const { id } = req.user;
        try {
            const data = await this.userService.exportUserData(id, req.user, getRequestContext(req), currentPassword, { confirmedWithGoogle });
            res.setHeader('Content-Disposition', `attachment; filename="tobeatraveller-data-${id}.json"`);
            res.setHeader('Content-Type', 'application/json');
            res.status(200).json(data);
        } catch (error) {
            next(error);
        }
    }

    async deleteUserMe(req, res, next) {
        const { error, currentPassword, confirmedWithGoogle } = this._identityProof(req);
        if (error) return next(error);
        try {
            await this._deleteUserAndCleanupImages(req.user.id, req.user, getRequestContext(req), currentPassword, { confirmedWithGoogle });
            res.status(200).json({ message: "Account deleted" });
        } catch (error) {
            next(error);
        }
    }

    async deleteUserById(req, res, next) {
        try {
            await this._deleteUserAndCleanupImages(req.params.id, req.user, getRequestContext(req));
            res.status(200).json({ message: "User deleted" });
        } catch (error) {
            next(error);
        }
    }

    async _deleteUserAndCleanupImages(id, actingUser = null, requestContext = {}, currentPassword = undefined, identity = {}) {
        const { user, imagePublicIds } = await this.userService.deleteUser(id, actingUser, requestContext, currentPassword, identity);
        const avatarPublicId = extractCloudinaryPublicId(user.avatarUrl);
        const publicIds = avatarPublicId ? [avatarPublicId, ...imagePublicIds] : imagePublicIds;
        await Promise.all(publicIds.map(publicId => this.cloudinaryService.deleteImage(publicId).catch(() => {})));
    }

    async getSuggestedUsers(req, res, next) {
        try {
            const users = await this.userService.getSuggestedUsers(req.user.id, contentLanguageOf(req));
            res.status(200).json(users);
        } catch (error) {
            next(error);
        }
    }

    async getAllUsersFiltered(req, res, next) {
        try {
            const { searchName = '', page, limit, sortBy = 'username' } = req.query;
            const filters = {
                searchName,
                page: pageNumberFrom(page),
                limit: pageSizeFrom(limit, DEFAULT_USERS_PAGE_SIZE),
                sortBy,
                viewerId: req.user?.id,
            };
            const { users, totalPages, currentPage, totalCount } = await this.userService.getFilteredAllUsers(filters);
            res.status(200).json({ users, totalPages, currentPage, totalCount });
        } catch (error) {
            next(error);
        }
    }

    async getSignupBreakdown(req, res, next) {
        try {
            res.status(200).json(await this.userService.getSignupBreakdown());
        } catch (error) {
            next(error);
        }
    }

    async getAllUsersForAdmin(req, res, next) {
        try {
            const { searchName = '', page, limit, sortBy = 'username', role, isPremium } = req.query;
            const filters = {
                searchName,
                page: pageNumberFrom(page),
                limit: pageSizeFrom(limit, DEFAULT_ADMIN_USERS_PAGE_SIZE),
                sortBy,
                role,
                isPremium: isPremium === undefined ? undefined : isPremium === 'true',
            };
            const { users, totalPages, currentPage, totalCount } = await this.userService.getFilteredAllUsersForAdmin(filters);
            res.status(200).json({ users, totalPages, currentPage, totalCount });
        } catch (error) {
            next(error);
        }
    }

    async updateUserRole(req, res, next) {
        const result = updateUserRoleSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Invalid role"));
        }
        try {
            const user = await this.userService.updateUserRole(req.params.id, result.data.role, req.user, getRequestContext(req));
            res.status(200).json({ id: user.id, role: user.role });
        } catch (error) {
            next(error);
        }
    }

    async updateUserTier(req, res, next) {
        const result = updateUserTierSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Invalid tier"));
        }
        try {
            const user = await this.userService.updateUserTier(req.params.id, result.data, req.user, getRequestContext(req));
            res.status(200).json({ id: user.id, isPremium: user.isPremium(), premiumUntil: user.premiumUntil });
        } catch (error) {
            next(error);
        }
    }

    async sendAdminNotice(req, res, next) {
        const result = adminNoticeSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.issues[0]?.message || "Invalid message"));
        }
        try {
            await this.userService.sendAdminNotice(req.params.id, result.data.message, req.user, getRequestContext(req));
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
}