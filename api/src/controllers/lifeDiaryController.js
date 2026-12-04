import { ValidationError } from '../errors/ValidationError.js';
import { createLifeDiaryEntrySchema, lifeDiaryEntrySchema } from '../utils/schemasValidation.js';
import { pageSizeFrom } from '../utils/pagination.js';

const DEFAULT_PAGE_SIZE = 30;

// The entry travels as JSON in a multipart field next to its photos; a missing or broken one
// is a bad request, not a crash.
const parseEntryField = (rawEntry) => {
    try {
        return { data: JSON.parse(rawEntry) };
    } catch {
        return { error: new ValidationError("Invalid life diary entry data") };
    }
};

export class LifeDiaryController {
    constructor(lifeDiaryService) {
        this.lifeDiaryService = lifeDiaryService;
    }

    async createEntry(req, res, next) {
        const { data, error } = parseEntryField(req.body.entry);
        if (error) return next(error);
        const result = createLifeDiaryEntrySchema.safeParse(data);
        if (!result.success) {
            return next(new ValidationError(result.error.errors[0]?.message || "Validation failed"));
        }
        try {
            const images = req.files?.images || [];
            const entry = await this.lifeDiaryService.createEntry(result.data, images, req.user.id);
            res.status(201).json(entry);
        } catch (error) {
            next(error);
        }
    }

    async getMyEntries(req, res, next) {
        try {
            const limit = pageSizeFrom(req.query.limit, DEFAULT_PAGE_SIZE);
            const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
            const page = await this.lifeDiaryService.getEntriesPageByUser(req.user.id, { limit, offset });
            res.status(200).json(page);
        } catch (error) {
            next(error);
        }
    }

    async getFreeTierUsage(req, res, next) {
        try {
            const usage = await this.lifeDiaryService.getFreeTierUsage(req.user.id);
            res.status(200).json(usage);
        } catch (error) {
            next(error);
        }
    }

    async updateEntry(req, res, next) {
        const { data, error } = parseEntryField(req.body.entry);
        if (error) return next(error);
        const result = lifeDiaryEntrySchema.safeParse(data);
        if (!result.success) {
            return next(new ValidationError(result.error.errors[0]?.message || "Validation failed"));
        }
        try {
            const { id } = req.params;
            const images = req.files?.images || [];
            const entry = await this.lifeDiaryService.updateEntry(id, result.data, images, req.user.id);
            res.status(200).json(entry);
        } catch (error) {
            next(error);
        }
    }

    async deleteEntry(req, res, next) {
        try {
            const { id } = req.params;
            await this.lifeDiaryService.deleteEntry(id, req.user.id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
}
