import bcrypt from "bcrypt";
import { v4 as uuidv4 } from 'uuid';
import db from '../db/clientPostgres.js';
import { ConflictError } from "../errors/ConflictError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { generateAvatar } from "../utils/avatar.js";
import { countryCodeFromIp } from "../utils/geoLookup.js";
import { signupDeviceFromUserAgent } from "../utils/signupDevice.js";
import { assertCurrentPassword } from "../utils/currentPassword.js";
import { finishAfterResponse } from "../utils/afterResponse.js";
import { logger } from "../utils/logger.js";
import { AUDIT_EVENTS } from "../utils/auditEvents.js";
import { ACTIVE_SUBSCRIPTION_STATUSES } from "../models/subscription.js";
import { ROLES, STAFF_ROLES } from "../utils/roles.js";
import { generatedUsername } from "../utils/generatedUsername.js";
import { referralCodeFromUsername } from "../utils/referralCode.js";
import { TERMS_VERSION } from "../utils/termsVersion.js";
import { isUsernameChange, USERNAME_CHANGE_COOLDOWN_DAYS, usernameChangeAvailableAt } from "../utils/usernameChange.js";

const SIGNUP_RECENT_DAYS = 30;
const USERNAME_ATTEMPTS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

// A staff-granted premium with no end date: far enough out to behave as
// "indefinite" without a magic null/sentinel value that isPremium() would
// need special-casing for.
const INDEFINITE_PREMIUM_YEARS = 100;

const manualPremiumEnd = (months) => {
    const end = new Date();
    if (months) end.setMonth(end.getMonth() + months);
    else end.setFullYear(end.getFullYear() + INDEFINITE_PREMIUM_YEARS);
    return end;
};

const latestDate = (...dates) => {
    const present = dates.filter(Boolean);
    return present.length ? new Date(Math.max(...present)) : null;
};

// Staff accounts are only a superadmin's to change: otherwise an admin could take the
// role from, or delete the account of, the superadmin above them.
const assertCanActOnAccount = (target, actingUser) => {
    if (STAFF_ROLES.includes(target.role) && actingUser.role !== ROLES.SUPERADMIN) {
        throw new ForbiddenError("Only a superadmin can change or delete a staff account");
    }
};

export class UserService {
    constructor(
        userRepository, itinerariesRepository, followRepository, emailService = null,
        lifeDiaryRepository = null, auditLogService = null, vanLogRepository = null,
        inventoryRepository = null, shoppingListRepository = null, packingChecklistRepository = null,
        subscriptionRepository = null, referralService = null, pushTokensRepository = null,
        badgeRepository = null, packingListRepository = null, notificationsService = null,
        subscriptionService = null, emailVerificationService = null, feedbackRepository = null,
        vanLevelsRepository = null, vehicleRepository = null, itineraryTranslationService = null
    ) {
        this.itineraryTranslationService = itineraryTranslationService;
        this.userRepository = userRepository;
        this.itinerariesRepository = itinerariesRepository;
        this.followRepository = followRepository;
        this.emailService = emailService;
        this.lifeDiaryRepository = lifeDiaryRepository;
        this.auditLogService = auditLogService;
        this.vanLogRepository = vanLogRepository;
        this.inventoryRepository = inventoryRepository;
        this.shoppingListRepository = shoppingListRepository;
        this.packingChecklistRepository = packingChecklistRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.referralService = referralService;
        this.pushTokensRepository = pushTokensRepository;
        this.badgeRepository = badgeRepository;
        this.packingListRepository = packingListRepository;
        this.notificationsService = notificationsService;
        this.subscriptionService = subscriptionService;
        this.emailVerificationService = emailVerificationService;
        this.vanLevelsRepository = vanLevelsRepository;
        this.vehicleRepository = vehicleRepository;
        this.feedbackRepository = feedbackRepository;
    }

    async create(userData, context = {}) {
        await this._ensureEmailAvailable(userData.email);
        const username = await this._usernameForNewUser(userData);

        const hashedPassword = await bcrypt.hash(userData.password, 10);
        const savedUser = await this._saveNewUser({ ...userData, username, password: hashedPassword }, context);

        const verifyToken = await this._issueVerificationToken(savedUser.id);
        this._welcomeNewUser(savedUser, { verifyToken, referralCode: userData.referralCode });
        return savedUser;
    }

    // Google has confirmed the email is theirs, so there is nothing to confirm, and no password
    // until they set one.
    async createWithGoogle(userData, context = {}) {
        await this._ensureEmailAvailable(userData.email);
        const username = await this._usernameForNewUser(userData);

        const savedUser = await this._saveNewUser(
            { ...userData, username, password: null, googleId: userData.googleId, emailVerifiedAt: new Date() }, context
        );
        this._welcomeNewUser(savedUser, { verifyToken: undefined, referralCode: userData.referralCode });
        return savedUser;
    }

    async _saveNewUser(userData, { ip, userAgent } = {}) {
        const { password, username, email, location, termsAccepted, language, campaign, googleId, emailVerifiedAt } = userData;
        return this.userRepository.save({
            uuid: uuidv4(),
            username,
            email,
            password,
            googleId: googleId ?? null,
            emailVerifiedAt: emailVerifiedAt ?? null,
            location: location || null,
            avatarUrl: generateAvatar(username),
            termsAcceptedAt: termsAccepted ? new Date() : null,
            termsVersion: termsAccepted ? TERMS_VERSION : null,
            signupCountryCode: await countryCodeFromIp(ip),
            signupUserAgent: userAgent || null,
            signupUtmSource: campaign?.source || null,
            signupUtmMedium: campaign?.medium || null,
            signupUtmCampaign: campaign?.campaign || null,
            // This new user's own shareable code (not to be confused with the
            // `referralCode` they may have signed up *with*, handled below).
            referralCode: this.referralService?.codeFromUsername(username) ?? null,
            language: language ?? null,
        });
    }

    _welcomeNewUser(savedUser, { verifyToken, referralCode }) {
        const { username, email, language } = savedUser;
        this.emailService?.sendWelcome({ username, email, verifyToken, language })
            .catch(err => logger.error('[email] welcome failed:', err));

        if (referralCode && this.referralService) {
            finishAfterResponse(this.referralService.registerSignup(referralCode, savedUser.id))
                .catch(err => logger.error('[referral] register signup failed:', err));
        }
    }

    // Not being able to issue it must not stop the signup: the notice in the app
    // offers a new one.
    async _issueVerificationToken(userId) {
        try {
            return await this.emailVerificationService?.issueToken(userId);
        } catch (error) {
            logger.error('[email verification] could not issue the token at signup:', error);
            return undefined;
        }
    }

    async getAllUsers() {
        const users = await this.userRepository.getAllUsers();
        if (!users || users.length === 0) {
            throw new NotFoundError("No users found");
        }

        return users.map(user => user.toSimpleDTO());
    }

    async getFilteredAllUsers({ searchName, page, limit, sortBy, viewerId }) {
        const offset = (page - 1) * limit;

        const { users, total } = await this.userRepository.findByFilters({
            searchName,
            offset,
            limit,
            sortBy,
            viewerId,
            publicTripsOnly: true,
            // Browsing, a profile with nothing to show only fills the page; looked up by name, it is
            // someone a person wants to find and follow.
            onlyWithPublicTrips: !searchName,
        });

        // totalItineraries already comes from findByFilters' SQL; only
        // lastItinerary still needs a per-user follow-up query.
        await Promise.all(users.map(async (user) => {
            const lastItinerary = await this.itinerariesRepository.findLastByUserId(user.id);
            user.lastItinerary = lastItinerary ? lastItinerary.toSimpleDTO() : null;
        }));

        return {
            users: users.map(user => user.toFeaturedDTO()),
            totalPages: Math.ceil(total / limit),
            currentPage: page,
            totalCount: total,
        };
    }

    async getFilteredAllUsersForAdmin({ searchName, page, limit, sortBy, role, isPremium }) {
        const offset = (page - 1) * limit;

        const { users, total } = await this.userRepository.findByFilters({
            searchName,
            offset,
            limit,
            sortBy,
            role,
            isPremium,
        });

        return {
            users: users.map(user => user.toAdminDTO()),
            totalPages: Math.ceil(total / limit),
            currentPage: page,
            totalCount: total,
        };
    }

    async updateUserRole(targetId, newRole, actingUser, { ip, userAgent } = {}) {
        if (targetId === actingUser.id) {
            throw new ForbiddenError("You cannot change your own role");
        }
        if (newRole === ROLES.SUPERADMIN && actingUser.role !== ROLES.SUPERADMIN) {
            throw new ForbiddenError("Only a superadmin can grant the superadmin role");
        }

        const previousUser = await this.userRepository.getUserById(targetId);
        if (!previousUser) throw new NotFoundError("User not found");
        assertCanActOnAccount(previousUser, actingUser);

        const user = await this.userRepository.updateRole(targetId, newRole);

        this.auditLogService?.log({
            actorId: actingUser.id, actorUsername: actingUser.username,
            action: AUDIT_EVENTS.ROLE_UPDATED,
            targetUserId: targetId, targetUsername: user.username,
            metadata: { previousRole: previousUser.role, newRole },
            ipAddress: ip, userAgent,
        });

        return user;
    }

    // A one-off notice from staff to a single user (e.g. a moderation
    // warning), delivered through the same in-app/push pipeline as any other
    // notification, but with a free-text body instead of a fixed template.
    async sendAdminNotice(targetId, message, actingUser, { ip, userAgent } = {}) {
        if (targetId === actingUser.id) {
            throw new ForbiddenError("You cannot send yourself a notice");
        }

        const target = await this.userRepository.getUserById(targetId);
        if (!target) throw new NotFoundError("User not found");

        const delivered = await this.notificationsService?.createNotification({
            userId: targetId, actorId: actingUser.id, type: 'admin_notice', message,
        });
        if (!delivered) throw new Error("Failed to send the notice");

        this.auditLogService?.log({
            actorId: actingUser.id, actorUsername: actingUser.username,
            action: AUDIT_EVENTS.ADMIN_NOTICE_SENT,
            targetUserId: targetId, targetUsername: target.username,
            metadata: { message },
            ipAddress: ip, userAgent,
        });
    }

    // Staff gift or take away premium. A gift never shortens the premium the
    // user already has (paid, earned by invites or gifted before), and taking
    // it away keeps them premium until the period they paid for ends.
    async updateUserTier(targetId, { tier, months = null }, actingUser, { ip, userAgent } = {}) {
        const previousUser = await this.userRepository.getUserById(targetId);
        if (!previousUser) throw new NotFoundError("User not found");
        assertCanActOnAccount(previousUser, actingUser);

        const paidUntil = await this._paidPremiumUntil(targetId);
        const currentUntil = previousUser.isPremium() ? new Date(previousUser.premiumUntil) : null;
        const premiumUntil = tier === 'premium'
            ? latestDate(manualPremiumEnd(months), paidUntil, currentUntil)
            : paidUntil;
        const user = await this.userRepository.updatePremiumUntil(targetId, premiumUntil);

        this.auditLogService?.log({
            actorId: actingUser.id, actorUsername: actingUser.username,
            action: AUDIT_EVENTS.TIER_UPDATED,
            targetUserId: targetId, targetUsername: user.username,
            metadata: {
                previousTier: previousUser.isPremium() ? 'premium' : 'free', newTier: tier,
                months, premiumUntil, keptPaidSubscription: Boolean(paidUntil),
            },
            ipAddress: ip, userAgent,
        });

        return user;
    }

    async _paidPremiumUntil(userId) {
        const subscriptions = await this.subscriptionRepository?.findByUserId(userId) ?? [];
        const now = new Date();
        return latestDate(...subscriptions
            .filter((subscription) => ACTIVE_SUBSCRIPTION_STATUSES.includes(subscription.status))
            .map((subscription) => new Date(subscription.currentPeriodEnd))
            .filter((periodEnd) => periodEnd > now));
    }

    async getUserForAuth(id) {
        const user = await this.userRepository.getUserById(id);
        if (!user) {
            throw new NotFoundError("User not found");
        }

        return user.toSimpleDTO();
    }

    // For profile links by name (/@username): the same profile, and the same
    // fields for each viewer, as by id.
    async getUserByUsername(username, requestingUserId) {
        const user = await this.userRepository.findByName(username);
        if (!user) {
            throw new NotFoundError("User not found");
        }
        return this.getUserById(user.id, requestingUserId);
    }

    async getUserById(id, requestingUserId) {
        const user = await this.userRepository.getUserById(id);
        if (!user) {
            throw new NotFoundError("User not found");
        }

        const [itineraries, followersListIds, followingListIds, activeTrip] = await Promise.all([
            this.itinerariesRepository.findPublicByUserId(id),
            this.followRepository.getFollowers(id),
            this.followRepository.getFollowing(id),
            this.itinerariesRepository.findActiveByUserId(id),
        ]);

        user.itineraries = itineraries.map(itinerary => itinerary.toDTO());
        user.followersListIds = followersListIds;
        user.followingListIds = followingListIds;
        user.activeTrip = activeTrip ? activeTrip.toSimpleDTO() : null;

        if (requestingUserId !== id) {
            return user.toPublicDTO();
        }

        // Only meaningful for the self view (toPublicDTO() strips it anyway),
        // so skip the extra query when viewing someone else's profile. Same
        // "first ever subscription" check createCheckoutSession relies on;
        // defaults to false (no trial offered) if subscriptionRepository
        // isn't wired, rather than risk advertising an unverifiable trial.
        user.isTrialEligible = this.subscriptionRepository
            ? !(await this.subscriptionRepository.hasAnySubscription(id))
            : false;

        return user.toDTO();
    }

    async updateUser(id, userData, { ip, userAgent } = {}) {
        const user = await this.userRepository.getUserById(id);
        if (!user) {
            throw new NotFoundError("User not found");
        }
        // Checked only when the name is edited: an unchanged one is theirs
        // already, whatever it may collide with.
        const previousUsername = user.username;
        if (userData.username && userData.username !== previousUsername) {
            await this._ensureUsernameAvailable(userData.username, id);
        }
        const renamed = isUsernameChange(previousUsername, userData.username);
        if (renamed && usernameChangeAvailableAt(user.usernameChangedAt)) {
            throw new ConflictError(`The username can only be changed once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days.`, "username");
        }

        user.updateProfile(
            userData.name,
            userData.location,
            Object.hasOwn(userData, "avatarUrl") ? userData.avatarUrl : user.avatarUrl,
            userData.bio,
            userData.about,
            userData.username
        );

        const updatedUser = await this.userRepository.updateUser(id, user);
        if (renamed) {
            await this.referralService?.changeCodeForUsername(id, updatedUser.username);
            // Links and invite codes follow the name: who changed it, when and from what.
            this.auditLogService?.log({
                actorId: id, actorUsername: updatedUser.username,
                action: AUDIT_EVENTS.USERNAME_CHANGED,
                targetUserId: id, targetUsername: updatedUser.username,
                metadata: { previousUsername, newUsername: updatedUser.username },
                ipAddress: ip, userAgent,
            });
        }
        return updatedUser;
    }

    async changePassword(id, currentPassword, newPassword, { ip, userAgent } = {}) {
        const user = await this.userRepository.getUserById(id);
        if (!user) throw new NotFoundError("User not found");

        await assertCurrentPassword(user, currentPassword);

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await this.userRepository.updatePassword(id, hashedPassword);

        this.emailService?.sendPasswordChanged({ username: user.username, email: user.email, language: user.language })
            .catch(err => logger.error('[email] password changed failed:', err));

        this.auditLogService?.log({
            actorId: id, actorUsername: user.username,
            action: AUDIT_EVENTS.PASSWORD_CHANGED,
            ipAddress: ip, userAgent,
        });

        // For the controller to open a new session on the device that changed it: the
        // new password ended all the others, this one included.
        return user.toSimpleDTO();
    }

    // The language the user last used the app in, for the emails sent to
    // them from then on.
    async updateLanguage(id, language) {
        await this.userRepository.updateLanguage(id, language);
    }

    // Signed in, someone they already follow (or themselves) is no suggestion.
    // None left is a normal answer, not an error: they may follow everyone.
    async getFeaturedUsers(viewerId = null) {
        const users = await this.userRepository.getFeaturedUsers(viewerId);

        await Promise.all(users.map(async (user) => {
            const [total, lastItinerary] = await Promise.all([
                this.itinerariesRepository.getTotalByUserId(user.id),
                this.itinerariesRepository.findLastByUserId(user.id),
            ]);
            user.totalItineraries = total;
            user.lastItinerary = lastItinerary ? lastItinerary.toSimpleDTO() : null;
        }));

        return users.map(user => user.toFeaturedDTO());
    }

    async getSuggestedUsers(currentUserId, language = null) {
        const users = await this.userRepository.findSuggested(currentUserId);
        const lastItineraries = await Promise.all(users.map(async (user) => {
            const [total, lastItinerary] = await Promise.all([
                this.itinerariesRepository.getTotalByUserId(user.id),
                this.itinerariesRepository.findLastByUserId(user.id),
            ]);
            user.totalItineraries = total;
            return lastItinerary;
        }));
        const found = lastItineraries.filter(Boolean);
        if (found.length) await this.itineraryTranslationService?.translateItineraries(found, language, currentUserId);
        users.forEach((user, index) => {
            user.lastItinerary = lastItineraries[index] ? lastItineraries[index].toSimpleDTO() : null;
        });
        return users.map(u => u.toFeaturedDTO());
    }

    // `confirmedWithGoogle`: the owner proved it is them with Google instead of the password.
    async deleteUser(id, actingUser = null, { ip, userAgent } = {}, currentPassword = undefined, { confirmedWithGoogle = false } = {}) {
        const user = await this.userRepository.getUserById(id);
        if (!user) throw new NotFoundError("User not found");
        if (actingUser?.id === id && !confirmedWithGoogle) await assertCurrentPassword(user, currentPassword);
        else if (actingUser) assertCanActOnAccount(user, actingUser);

        // Collected before the delete cascades, since itinerary/diary rows
        // (and their photo_public_id columns) won't exist to query afterwards.
        const [itineraryImagePublicIds, lifeDiaryImagePublicIds, receiptPhotoPublicIds] = await Promise.all([
            this.itinerariesRepository.findImagePublicIdsByUserId(id),
            this.lifeDiaryRepository ? this.lifeDiaryRepository.findImagePublicIdsByUserId(id) : [],
            this.vanLogRepository ? this.vanLogRepository.findReceiptPublicIdsByUserId(id) : [],
        ]);

        await this.subscriptionService?.closeBillingAccount(user);

        await this.userRepository.deleteUser(id);

        this.emailService?.sendAccountDeleted({ username: user.username, email: user.email, language: user.language })
            .catch(err => logger.error('[email] account deleted failed:', err));

        if (actingUser) {
            const action = actingUser.id === id ? AUDIT_EVENTS.ACCOUNT_DELETED_BY_SELF : AUDIT_EVENTS.ACCOUNT_DELETED_BY_ADMIN;
            this.auditLogService?.log({
                actorId: actingUser.id, actorUsername: actingUser.username,
                action, targetUserId: id, targetUsername: user.username,
                ipAddress: ip, userAgent,
            });
        }

        return { user, imagePublicIds: [...itineraryImagePublicIds, ...lifeDiaryImagePublicIds, ...receiptPhotoPublicIds] };
    }

    async exportUserData(id, actingUser, { ip, userAgent } = {}, currentPassword = undefined, { confirmedWithGoogle = false } = {}) {
        const user = await this.userRepository.getUserById(id);
        if (!user) throw new NotFoundError("User not found");
        if (!confirmedWithGoogle) await assertCurrentPassword(user, currentPassword);

        const [
            itineraries, followers, following, commentsResult, likesResult, favoritesResult,
            lifeDiaryEntries, vanLogEntries, inventoryItems, shoppingListItems, packingChecklistItems, packingLists,
            pushDevices, badges, countryStamps, declaredCountries, previousReferralCodes, signup, subscriptions, blockedUsersResult,
            feedback, vanLevels, vehicle, maintenanceReminders,
        ] = await Promise.all([
            this.itinerariesRepository.findByUserId(id),
            this.followRepository.getFollowers(id),
            this.followRepository.getFollowing(id),
            db.query(
                `SELECT ic.id, ic.content, ic.created_at, i.title AS itinerary_title
                 FROM itinerary_comments ic
                 JOIN itineraries i ON ic.itinerary_id = i.id
                 WHERE ic.user_id = $1 ORDER BY ic.created_at DESC`, [id]
            ),
            db.query(
                `SELECT il.itinerary_id, i.title, il.created_at
                 FROM itinerary_likes il
                 JOIN itineraries i ON il.itinerary_id = i.id
                 WHERE il.user_id = $1 ORDER BY il.created_at DESC`, [id]
            ),
            db.query(
                `SELECT f.itinerary_id, i.title, f.created_at
                 FROM favorites f
                 JOIN itineraries i ON f.itinerary_id = i.id
                 WHERE f.user_id = $1 ORDER BY f.created_at DESC`, [id]
            ),
            this.lifeDiaryRepository ? this.lifeDiaryRepository.findByUserId(id) : [],
            this.vanLogRepository ? this.vanLogRepository.findByUserId(id) : [],
            this.inventoryRepository ? this.inventoryRepository.findByUserId(id) : [],
            this.shoppingListRepository ? this.shoppingListRepository.findByUserId(id) : [],
            this.packingChecklistRepository ? this.packingChecklistRepository.findByUserId(id) : [],
            this.packingListRepository ? this.packingListRepository.findByUserId(id) : [],
            this.pushTokensRepository ? this.pushTokensRepository.findByUserId(id) : [],
            this.badgeRepository ? this.badgeRepository.findEarnedByUserId(id) : [],
            this.badgeRepository ? this.badgeRepository.findStampedCountries(id) : [],
            this.badgeRepository ? this.badgeRepository.findDeclaredCountries(id) : [],
            this.userRepository.findRetiredReferralCodes(id),
            this.userRepository.getSignupMetadata(id),
            this.subscriptionRepository ? this.subscriptionRepository.findByUserId(id) : [],
            db.query(
                `SELECT u.username, b.created_at
                 FROM user_blocks b
                 JOIN users u ON u.id = b.blocked_id
                 WHERE b.blocker_id = $1 ORDER BY b.created_at DESC`, [id]
            ),
            this.feedbackRepository ? this.feedbackRepository.findByUserId(id) : [],
            this.vanLevelsRepository ? this.vanLevelsRepository.findByUserId(id) : null,
            this.vehicleRepository ? this.vehicleRepository.findByUserId(id) : null,
            this.vehicleRepository ? this.vehicleRepository.findReminders(id) : [],
        ]);

        // Same batched entry+images composition as LifeDiaryService.getEntriesByUser.
        if (this.lifeDiaryRepository && lifeDiaryEntries.length) {
            const images = await this.lifeDiaryRepository.getImagesByEntryIds(lifeDiaryEntries.map(entry => entry.id));
            const imagesByEntryId = images.reduce((acc, image) => {
                (acc[image.entryId] ??= []).push(image);
                return acc;
            }, {});
            lifeDiaryEntries.forEach(entry => { entry.images = imagesByEntryId[entry.id] ?? []; });
        }

        // Logged only once the export data is actually assembled, so the
        // audit trail never claims a success that a later failure undoes.
        this.auditLogService?.log({
            actorId: actingUser.id, actorUsername: actingUser.username,
            action: AUDIT_EVENTS.DATA_EXPORTED, targetUserId: id, targetUsername: user.username,
            ipAddress: ip, userAgent,
        });

        return {
            exportedAt: new Date().toISOString(),
            profile: {
                id: user.id,
                username: user.username,
                email: user.email,
                name: user.name,
                bio: user.bio,
                about: user.about,
                location: user.location,
                avatarUrl: user.avatarUrl,
                referralCode: user.referralCode,
                // Earlier codes, kept for a year after a change of username.
                previousReferralCodes,
                language: user.language,
                emailVerifiedAt: user.emailVerifiedAt ?? null,
                signsInWithGoogle: Boolean(user.googleId),
                createdAt: user.createdAt,
                // Where the account was created from: the country (worked out from the address,
                // which is not kept), the browser or device and the campaign link it came through.
                signup,
            },
            billing: {
                stripeCustomerId: user.stripeCustomerId ?? null,
                premiumUntil: user.premiumUntil ?? null,
                subscriptions: subscriptions.map(subscription => ({
                    stripeSubscriptionId: subscription.stripeSubscriptionId,
                    status: subscription.status,
                    currentPeriodEnd: subscription.currentPeriodEnd,
                    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
                    startedAt: subscription.createdAt,
                })),
            },
            itineraries: itineraries.map(i => i.toDTO()),
            comments: commentsResult.rows,
            likes: likesResult.rows,
            savedTrips: favoritesResult.rows,
            lifeDiaryEntries: lifeDiaryEntries.map(entry => entry.toDTO()),
            vanLogEntries: vanLogEntries.map(entry => entry.toDTO()),
            supplies: {
                inventory: inventoryItems.map(item => item.toDTO()),
                shoppingList: shoppingListItems.map(item => item.toDTO()),
                vanLevels: vanLevels ? vanLevels.toDTO() : null,
            },
            vehicle: {
                profile: vehicle ? vehicle.toDTO() : null,
                maintenanceReminders: maintenanceReminders.map(reminder => reminder.toDTO()),
            },
            packingLists: packingLists.map(list => ({
                ...list.toDTO(),
                items: packingChecklistItems.filter(item => item.listId === list.id).map(item => item.toDTO()),
            })),
            pushDevices,
            badges,
            countryStamps,
            declaredCountries,
            followers: followers.map(f => ({ id: f.id, username: f.username })),
            blockedUsers: blockedUsersResult.rows.map(row => ({ username: row.username, blockedAt: row.created_at })),
            following: following.map(f => ({ id: f.id, username: f.username })),
            feedback: feedback.map(({ kind, message, page, device, status, createdAt }) => ({ kind, message, page, device, status, createdAt })),
        };
    }

    // Where the community grows from, for the team: counts only, never one person's sign-up.
    async getSignupBreakdown(now = new Date()) {
        const since = new Date(now.getTime() - SIGNUP_RECENT_DAYS * DAY_MS);
        const [countries, userAgents, campaigns] = await Promise.all([
            this.userRepository.countSignupsByCountry(since),
            this.userRepository.countSignupsByUserAgent(since),
            this.userRepository.countSignupsByCampaign(since),
        ]);

        const devices = new Map();
        for (const { userAgent, total, recent } of userAgents) {
            const device = signupDeviceFromUserAgent(userAgent);
            const counted = devices.get(device) ?? { device, total: 0, recent: 0 };
            devices.set(device, { device, total: counted.total + total, recent: counted.recent + recent });
        }

        return {
            recentDays: SIGNUP_RECENT_DAYS,
            countries,
            campaigns,
            devices: [...devices.values()].sort((a, b) => b.total - a.total),
        };
    }

    // Asked by someone signed in, their own name (in other capitals) and
    // their own earlier codes count as available to them.
    async isUsernameAvailable(username, currentUserId = null) {
        if (!username || username.length < 2) return false;
        const existing = await this.userRepository.findByName(username);
        if (existing && existing.id !== currentUserId) return false;
        return !(await this.userRepository.isReferralCodeTakenByOther(referralCodeFromUsername(username), currentUserId));
    }

    async _usernameForNewUser({ username, name }) {
        if (username) {
            await this._ensureUsernameAvailable(username);
            return username;
        }
        for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt++) {
            const candidate = generatedUsername(name);
            if (await this.isUsernameAvailable(candidate)) return candidate;
        }
        throw new Error("No free username could be generated");
    }

    // A name that was someone's invite code (their old username, kept for a
    // while) is taken too: whoever took it would receive their invitations.
    async _ensureUsernameAvailable(username, currentUserId = null) {
        const existingUser = await this.userRepository.findByName(username);
        const takenAsCode = username
            && await this.userRepository.isReferralCodeTakenByOther(referralCodeFromUsername(username), currentUserId);
        if ((existingUser && existingUser.id !== currentUserId) || takenAsCode) {
            throw new ConflictError("Username is not available. Please choose another one.", "username");
        }
    }

    async _ensureEmailAvailable(email) {
        const existingByEmail = await this.userRepository.findByEmail(email);
        if (existingByEmail) {
            throw new ConflictError("Email already in use", "email");
        }
    }
}
