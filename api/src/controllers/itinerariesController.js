import { ValidationError } from '../errors/ValidationError.js';
import { contentLanguageOf } from '../utils/contentLanguage.js';
import { pageNumberFrom, pageSizeFrom } from '../utils/pagination.js';
import { itineraryFiltersQuerySchema } from '../utils/schemasValidation.js';

const DEFAULT_ITINERARIES_PAGE_SIZE = 10;

export class ItinerariesController {
    constructor(itinerariesService) {
        this.itinerariesService = itinerariesService;
    }

    async filterItinerariesBy(req, res, next) {
        const parsed = itineraryFiltersQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            const firstError = parsed.error.issues[0];
            return next(new ValidationError(firstError?.message || "Invalid filters", firstError?.path?.[0]));
        }
        try {
            const filters = {
                ...parsed.data,
                page: pageNumberFrom(req.query.page),
                limit: pageSizeFrom(req.query.limit, DEFAULT_ITINERARIES_PAGE_SIZE),
                viewerId: req.user?.id,
            };

            const {
                itineraries,
                totalPages,
                totalItems
            } = await this.itinerariesService.getFilteredItineraries(filters, contentLanguageOf(req));
            res.status(200).json({
                itineraries,
                totalPages,
                totalItems,
                page: filters.page
            });
        } catch (error) {
            next(error);
        }
    }

    async getStats(req, res, next) {
        try {
            const stats = await this.itinerariesService.getStats();
            res.status(200).json(stats);
        } catch (error) {
            next(error);
        }
    }

    async featuredItineraries(req, res, next) {
        try {
            const itineraries = await this.itinerariesService.getFeaturedItineraries(contentLanguageOf(req));
            res.status(200).json(itineraries)
        } catch (error) {
            next(error)
        }
    }

    async getDestinations(req, res, next) {
        try {
            const destinations = await this.itinerariesService.getDestinations();
            res.status(200).json(destinations);
        } catch (error) {
            next(error);
        }
    }

    async getCountries(req, res, next) {
        try {
            const countries = await this.itinerariesService.getCountries();
            res.status(200).json(countries);
        } catch (error) {
            next(error);
        }
    }

    async getPlacesInBounds(req, res, next) {
        try {
            const minLat = parseFloat(req.query.minLat);
            const maxLat = parseFloat(req.query.maxLat);
            const minLon = parseFloat(req.query.minLon);
            const maxLon = parseFloat(req.query.maxLon);

            if ([minLat, maxLat, minLon, maxLon].some(Number.isNaN)) {
                return next(new ValidationError('minLat, maxLat, minLon and maxLon are required'));
            }
            if (minLat > maxLat || minLon > maxLon) {
                return next(new ValidationError('Invalid bounds: min must not be greater than max'));
            }

            const places = await this.itinerariesService.getPlacesInBounds({ minLat, maxLat, minLon, maxLon });
            res.status(200).json(places);
        } catch (error) {
            next(error);
        }
    }

    async getFeed(req, res, next) {
        try {
            const userId = req.user.id;
            const result = await this.itinerariesService.getFeed(userId, pageNumberFrom(req.query.page), contentLanguageOf(req));
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    async getItinerariesByUserId(req, res, next) {
        try {
            const { id } = req.params;
            const itineraries = await this.itinerariesService.getItinerariesByUserId(id, req.user?.id, contentLanguageOf(req));
            res.status(200).json(itineraries)
        } catch (error) {
            next(error)
        }
    }

    async getMyItineraries(req, res, next) {
        try {
            const itineraries = await this.itinerariesService.getAllItinerariesByUserId(req.user.id);
            res.status(200).json(itineraries)
        } catch (error) {
            next(error)
        }
    }
}