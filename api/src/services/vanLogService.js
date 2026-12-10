import { ForbiddenError } from '../errors/ForbiddenError.js';
import { hasFullAccess } from '../utils/entitlements.js';
import { FREE_TIER_LIMITS } from '../utils/freeTierLimits.js';
import { assertStillExists, findClientCreatedEntity, getOwnedEntity } from '../utils/ownedEntity.js';

// Freemium pilot: Van Log is free to browse and to add entries to up to this
// many, then requires Premium for unlimited entries. Staff and premium users
// bypass it entirely, mirroring requirePremium's own staff bypass.
const FREE_ENTRY_LIMIT = FREE_TIER_LIMITS.vanLogEntries;

const RECEIPT_PHOTO_FOLDER = "van-log-receipts";
const ENTRY_NOT_FOUND_MESSAGE = "Van log entry not found";

export class VanLogService {
    constructor(vanLogRepository, cloudinaryService, itineraryRepository, userRepository, badgeService = null) {
        this.vanLogRepository = vanLogRepository;
        this.cloudinaryService = cloudinaryService;
        this.itineraryRepository = itineraryRepository;
        this.userRepository = userRepository;
        this.badgeService = badgeService;
    }

    async createEntry(data, userId) {
        // Checked before the free-tier cap: replaying the create that reached
        // the cap must return that entry, not a "limit reached" error.
        const alreadyCreated = await findClientCreatedEntity(this.vanLogRepository, data.id, userId);
        if (alreadyCreated) return alreadyCreated.toDTO();

        await this._assertCanCreateEntry(userId);
        if (data.itineraryId) await this._getOwnedItinerary(data.itineraryId, userId);
        const entry = await this.vanLogRepository.create({ ...data, userId });
        this.badgeService?.evaluateUserInBackground(userId);
        return entry.toDTO();
    }

    async getEntriesByUser(userId, filters) {
        const entries = await this.vanLogRepository.findByUserId(userId, filters);
        return entries.map(entry => entry.toDTO());
    }

    async updateEntry(id, data, userId) {
        const entry = await this._getOwnedEntry(id, userId);
        if (data.itineraryId) await this._getOwnedItinerary(data.itineraryId, userId);
        const updated = assertStillExists(await this.vanLogRepository.update(entry.id, data), ENTRY_NOT_FOUND_MESSAGE);
        // An edit can add a location in a new country.
        this.badgeService?.evaluateUserInBackground(userId);
        return updated.toDTO();
    }

    async deleteEntry(id, userId) {
        const entry = await this._getOwnedEntry(id, userId);
        if (entry.receiptPhotoPublicId) {
            await this.cloudinaryService.deleteImage(entry.receiptPhotoPublicId).catch(() => {});
        }
        await this.vanLogRepository.delete(id);
    }

    async setReceiptPhoto(id, userId, file) {
        const entry = await this._getOwnedEntry(id, userId);
        // The old photo goes only once the new one is saved: deleting it first left the entry
        // pointing at a deleted file whenever the upload failed.
        const result = await this.cloudinaryService.uploadImageFromBuffer(file.buffer, RECEIPT_PHOTO_FOLDER);
        let updated;
        try {
            updated = assertStillExists(await this.vanLogRepository.updateReceiptPhoto(entry.id, {
                url: result.secure_url,
                publicId: result.public_id,
            }), ENTRY_NOT_FOUND_MESSAGE);
        } catch (error) {
            await this.cloudinaryService.deleteImage(result.public_id).catch(() => {});
            throw error;
        }
        if (entry.receiptPhotoPublicId) {
            await this.cloudinaryService.deleteImage(entry.receiptPhotoPublicId).catch(() => {});
        }
        return updated.toDTO();
    }

    async removeReceiptPhoto(id, userId) {
        const entry = await this._getOwnedEntry(id, userId);
        const updated = assertStillExists(
            await this.vanLogRepository.updateReceiptPhoto(entry.id, { url: null, publicId: null }), ENTRY_NOT_FOUND_MESSAGE
        );
        if (entry.receiptPhotoPublicId) {
            await this.cloudinaryService.deleteImage(entry.receiptPhotoPublicId).catch(() => {});
        }
        return updated.toDTO();
    }

    async getStats(userId, filters = {}) {
        // byCountry ignora el filtro country, byTrip ignora el filtro trip, y
        // availableCurrencies ignora el filtro currency: cada uno debe seguir
        // listando todas sus propias opciones (dados los demás filtros) para
        // que su selector no se quede con una única opción en cuanto el
        // usuario elige un valor.
        const { country, ...filtersForCountryTotals } = filters;
        const { itineraryId, ...filtersForTripTotals } = filters;
        const { currency, ...filtersForCurrencyList } = filters;
        const [byCategory, byCountry, byTrip, availableCurrencies, freeTierUsage] = await Promise.all([
            this.vanLogRepository.getTotalsByCategory(userId, filters),
            this.vanLogRepository.getTotalsByCountry(userId, filtersForCountryTotals),
            this.vanLogRepository.getTotalsByTrip(userId, filtersForTripTotals),
            this.vanLogRepository.getDistinctCurrencies(userId, filtersForCurrencyList),
            this.getFreeTierUsage(userId),
        ]);
        return {
            totalsByCurrency: this._sumByCurrency(byCategory),
            byCategory,
            byCountry,
            byTrip,
            availableCurrencies,
            freeTierUsage,
        };
    }

    // Surfaced so the client can warn a free user before they hit the cap
    // (see FREE_ENTRY_LIMIT) instead of only finding out after a failed
    // create; `used` stays null when the cap doesn't apply (premium/staff)
    // so the client never mistakes "not limited" for "used 0 of the limit".
    async getFreeTierUsage(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (hasFullAccess(user)) {
            return { limited: false, used: null, limit: FREE_ENTRY_LIMIT };
        }

        const used = await this.vanLogRepository.countByUserId(userId);
        return { limited: true, used, limit: FREE_ENTRY_LIMIT };
    }

    // One grand total per currency present, instead of a single number that
    // would silently add e.g. EUR and USD amounts together.
    _sumByCurrency(rows) {
        const totals = new Map();
        for (const row of rows) {
            if (row.currency == null) continue;
            totals.set(row.currency, (totals.get(row.currency) ?? 0) + row.total);
        }
        return [...totals.entries()].map(([currency, total]) => ({ currency, total }));
    }

    async _getOwnedEntry(id, userId) {
        return getOwnedEntity(this.vanLogRepository, id, userId, ENTRY_NOT_FOUND_MESSAGE);
    }

    async _getOwnedItinerary(itineraryId, userId) {
        return getOwnedEntity(this.itineraryRepository, itineraryId, userId, "Itinerary not found");
    }

    async _assertCanCreateEntry(userId) {
        const usage = await this.getFreeTierUsage(userId);
        if (usage.limited && usage.used >= usage.limit) {
            throw new ForbiddenError(
                `Free plan limit of ${FREE_ENTRY_LIMIT} van log entries reached`,
                'vanLogCap'
            );
        }
    }
}
