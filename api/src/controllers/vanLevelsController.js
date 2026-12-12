import { ValidationError } from '../errors/ValidationError.js';
import { vanLevelsSchema } from '../utils/schemasValidation.js';

export class VanLevelsController {
    constructor(vanLevelsService) {
        this.vanLevelsService = vanLevelsService;
    }

    async getLevels(req, res, next) {
        try {
            const levels = await this.vanLevelsService.getLevels(req.user.id);
            res.status(200).json(levels);
        } catch (error) {
            next(error);
        }
    }

    async updateLevels(req, res, next) {
        const result = vanLevelsSchema.safeParse(req.body);
        if (!result.success) {
            next(new ValidationError(result.error.errors[0]?.message || "Validation failed"));
            return;
        }
        try {
            const levels = await this.vanLevelsService.updateLevels(req.user.id, result.data);
            res.status(200).json(levels);
        } catch (error) {
            next(error);
        }
    }
}
