import { ForbiddenError } from '../errors/ForbiddenError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { logger } from '../utils/logger.js';
import { hasFullAccess } from '../utils/entitlements.js';
import { FREE_TIER_LIMITS } from '../utils/freeTierLimits.js';
import { assertStillExists, findClientCreatedEntity, getOwnedEntity } from '../utils/ownedEntity.js';

const CLOUDINARY_FOLDER = 'life-diary';
const ENTRY_NOT_FOUND_MESSAGE = "Life diary entry not found";

// Freemium: free to browse and to add entries up to this many, then requires
// Premium for unlimited entries. Staff and premium users bypass it entirely,
// same model as VanLogService's FREE_ENTRY_LIMIT.
const FREE_ENTRY_LIMIT = FREE_TIER_LIMITS.lifeDiaryEntries;

const WRITTEN_FIELDS = ['bestMoment', 'lessonLearned', 'memories', 'peopleMet'];
// A page with only a place and a date was saved, and earned the "First page" badge.
const hasSomethingOnThePage = (data, files) => WRITTEN_FIELDS.some((field) => data[field]?.trim()) || files.length > 0;

export class LifeDiaryService {
    constructor(lifeDiaryRepository, cloudinaryService, userRepository, badgeService = null) {
        this.lifeDiaryRepository = lifeDiaryRepository;
        this.cloudinaryService = cloudinaryService;
        this.userRepository = userRepository;
        this.badgeService = badgeService;
    }

    async createEntry(data, files, userId) {
        // Checked before the free-tier cap: replaying the create that reached
        // the cap must return that entry, not a "limit reached" error.
        const alreadyCreated = await findClientCreatedEntity(this.lifeDiaryRepository, data.id, userId);
        if (alreadyCreated) {
            alreadyCreated.images = await this.lifeDiaryRepository.getImagesByEntryIds([alreadyCreated.id]);
            return alreadyCreated.toDTO();
        }

        if (!hasSomethingOnThePage(data, files ?? [])) throw new ValidationError('validation.diaryEntryEmpty');
        await this._assertCanCreateEntry(userId);
        const entry = await this.lifeDiaryRepository.create({ ...data, userId });
        try {
            await this._addImages(entry, files ?? []);
        } catch (error) {
            // A half-made entry would be returned as a success when the client retries the
            // create with the same id, and its missing photos would never be stored.
            await this._discardEntry(entry);
            throw error;
        }
        this.badgeService?.evaluateUserInBackground(userId);
        return entry.toDTO();
    }

    async getEntriesPageByUser(userId, { limit, offset }) {
        const [entries, totalCount] = await Promise.all([
            this.lifeDiaryRepository.findByUserId(userId, { limit, offset }),
            this.lifeDiaryRepository.countByUserId(userId),
        ]);
        const images = await this.lifeDiaryRepository.getImagesByEntryIds(entries.map(entry => entry.id));
        const imagesByEntryId = images.reduce((acc, image) => {
            (acc[image.entryId] ??= []).push(image);
            return acc;
        }, {});
        entries.forEach(entry => { entry.images = imagesByEntryId[entry.id] ?? []; });
        return { entries: entries.map(entry => entry.toDTO()), totalCount };
    }

    async updateEntry(id, data, files, userId) {
        const entry = await this._getOwnedEntry(id, userId);

        const currentImages = await this.lifeDiaryRepository.getImagesByEntryIds([entry.id]);
        // No keepImageIds at all means "leave the gallery as is" (not "delete everything");
        // only an explicit array, even empty, is a real diff.
        let nextOrderIndex = currentImages.reduce((max, image) => Math.max(max, image.orderIndex ?? 0), -1) + 1;

        if (data.keepImageIds !== undefined) {
            const keepImageIds = new Set(data.keepImageIds);
            const keptImages = [];

            for (const image of currentImages) {
                if (keepImageIds.has(image.id)) {
                    keptImages.push(image);
                } else {
                    await this.lifeDiaryRepository.unlinkImage(entry.id, image.id);
                    await this._deleteStoredImage(image);
                }
            }

            nextOrderIndex = keptImages.reduce((max, image) => Math.max(max, image.orderIndex ?? 0), -1) + 1;
        }

        await this._addImages(entry, files ?? [], nextOrderIndex);

        const updated = assertStillExists(await this.lifeDiaryRepository.update(entry.id, data), ENTRY_NOT_FOUND_MESSAGE);
        updated.images = await this.lifeDiaryRepository.getImagesByEntryIds([entry.id]);
        // An edit can add a location in a new country.
        this.badgeService?.evaluateUserInBackground(userId);
        return updated.toDTO();
    }

    async deleteEntry(id, userId) {
        const entry = await this._getOwnedEntry(id, userId);

        const images = await this.lifeDiaryRepository.getImagesByEntryIds([entry.id]);
        await this.lifeDiaryRepository.delete(id);
        await Promise.all(images.map(image => this._deleteStoredImage(image)));
    }

    // After the row is gone, and never fatal: a Cloudinary failure must not leave the person
    // unable to delete their own entry, only an orphaned file that is logged.
    async _deleteStoredImage(image) {
        if (!image.photoPublicId) return;
        await this.cloudinaryService.deleteImage(image.photoPublicId)
            .catch(error => logger.error('[life diary] could not delete image', image.photoPublicId, error));
    }

    // Row first, as everywhere else: if it cannot be deleted its photos are kept, so the entry that
    // stays is not left pointing at files that are gone.
    async _discardEntry(entry) {
        try {
            await this.lifeDiaryRepository.delete(entry.id);
        } catch (error) {
            logger.error('[life diary] could not discard half-made entry', entry.id, error);
            return;
        }
        await Promise.all(entry.images.map(image => this._deleteStoredImage(image)));
    }

    async _addImages(entry, files, startIndex = 0) {
        for (let i = 0; i < files.length; i++) {
            const result = await this.cloudinaryService.uploadImageFromBuffer(files[i].buffer, CLOUDINARY_FOLDER);
            let image;
            try {
                image = await this.lifeDiaryRepository.linkImage(entry.id, result.secure_url, result.public_id, startIndex + i);
            } catch (error) {
                await this._deleteStoredImage({ photoPublicId: result.public_id });
                throw error;
            }
            entry.addImage(image);
        }
    }

    async _getOwnedEntry(id, userId) {
        return getOwnedEntity(this.lifeDiaryRepository, id, userId, ENTRY_NOT_FOUND_MESSAGE);
    }

    async getFreeTierUsage(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (hasFullAccess(user)) {
            return { limited: false, used: null, limit: FREE_ENTRY_LIMIT };
        }

        const used = await this.lifeDiaryRepository.countByUserId(userId);
        return { limited: true, used, limit: FREE_ENTRY_LIMIT };
    }

    async _assertCanCreateEntry(userId) {
        const usage = await this.getFreeTierUsage(userId);
        if (usage.limited && usage.used >= usage.limit) {
            throw new ForbiddenError(
                `Free plan limit of ${FREE_ENTRY_LIMIT} life diary entries reached`,
                'lifeDiaryCap'
            );
        }
    }
}
