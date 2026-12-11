import { ValidationError } from '../errors/ValidationError.js';
import { exchangeRatesQuerySchema } from '../utils/schemasValidation.js';

export class ExchangeRatesController {
    constructor(exchangeRatesService) {
        this.exchangeRatesService = exchangeRatesService;
    }

    async getLatestRates(req, res, next) {
        const result = exchangeRatesQuerySchema.safeParse(req.query);
        if (!result.success) {
            return next(new ValidationError(result.error.errors[0]?.message || "Validation failed"));
        }
        try {
            const rates = await this.exchangeRatesService.getLatestRates(result.data.base);
            res.status(200).json(rates);
        } catch (error) {
            next(error);
        }
    }
}
