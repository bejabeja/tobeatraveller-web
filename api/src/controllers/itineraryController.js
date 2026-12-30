import { createItineraryDataSchema, generateSmartItinerarySchema, itineraryIdParamSchema, itineraryVisibilitySchema, updateItineraryDataSchema } from "../utils/schemasValidation.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { ValidationError } from "../errors/ValidationError.js";
import { contentLanguageOf } from "../utils/contentLanguage.js";

const parseItineraryBody = (rawBody) => {
    try {
        return { data: JSON.parse(rawBody) };
    } catch {
        return { error: new ValidationError("Invalid itinerary data") };
    }
};

export class ItineraryController {
    constructor(itineraryService, itineraryRoadsService) {
        this.itineraryService = itineraryService;
        this.itineraryRoadsService = itineraryRoadsService;
    }
    async getItineraryById(req, res, next) {
        // Trip ids are UUIDs: any other id names no trip, and the database would turn it down as a bad request.
        if (!itineraryIdParamSchema.safeParse(req.params.id).success) return next(new NotFoundError("Itinerary not found"));
        try {
            const { id } = req.params;
            const itinerary = await this.itineraryService.getItineraryById(id, req.user?.id, contentLanguageOf(req));
            res.status(200).json(itinerary);
        } catch (error) {
            next(error);
        }
    }

    async getRoads(req, res, next) {
        if (!itineraryIdParamSchema.safeParse(req.params.id).success) return next(new NotFoundError("Itinerary not found"));
        try {
            const roads = await this.itineraryRoadsService.getRoads(req.params.id, req.user?.id);
            res.status(200).json({ roads });
        } catch (error) {
            next(error);
        }
    }

    async createItinerary(req, res, next) {
        const { data: rawItinerary, error: parseError } = parseItineraryBody(req.body.itinerary);
        if (parseError) return next(parseError);

        const validation = createItineraryDataSchema.safeParse(rawItinerary);
        if (!validation.success) {
            const firstError = validation.error.issues[0];
            return next(new ValidationError(firstError?.message || "Itinerary validation failed", firstError?.path?.[0]));
        }

        try {
            const file = req.files?.file?.[0];
            const images = req.files?.images || [];
            const newItinerary = await this.itineraryService.createItinerary(validation.data, file, images, req.user.id, contentLanguageOf(req));
            res.status(201).json(newItinerary);
        } catch (error) {
            next(error);
        }
    }

    async cloneItinerary(req, res, next) {
        try {
            const { id } = req.params;
            const cloned = await this.itineraryService.cloneItinerary(id, req.user.id);
            res.status(201).json(cloned);
        } catch (error) {
            next(error);
        }
    }

    async deleteItinerary(req, res, next) {
        try {
            const { id } = req.params;
            await this.itineraryService.deleteItinerary(id, req.user.id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }

    async updateItinerary(req, res, next) {
        const { data: rawItinerary, error: parseError } = parseItineraryBody(req.body.itinerary);
        if (parseError) return next(parseError);

        const validation = updateItineraryDataSchema.safeParse(rawItinerary);
        if (!validation.success) {
            const firstError = validation.error.issues[0];
            return next(new ValidationError(firstError?.message || "Itinerary validation failed", firstError?.path?.[0]));
        }

        try {
            const { id } = req.params;
            const file = req.files?.file?.[0];
            const images = req.files?.images || [];
            await this.itineraryService.updateItinerary(id, validation.data, file, images, req.user.id);
            res.status(200).json({ message: "Itinerary updated successfully" });

        } catch (error) {
            next(error);
        }
    }

    async updateVisibility(req, res, next) {
        if (!itineraryIdParamSchema.safeParse(req.params.id).success) return next(new NotFoundError("Itinerary not found"));
        const validation = itineraryVisibilitySchema.safeParse(req.body);
        if (!validation.success) {
            const firstError = validation.error.issues[0];
            return next(new ValidationError(firstError?.message || "Visibility validation failed", firstError?.path?.[0]));
        }

        try {
            await this.itineraryService.setVisibility(req.params.id, validation.data.isPublic, req.user.id);
            res.status(200).json({ isPublic: validation.data.isPublic });
        } catch (error) {
            next(error);
        }
    }

    async generateSmartItinerary(req, res, next) {
        const validation = generateSmartItinerarySchema.safeParse(req.body);
        if (!validation.success) {
            const firstError = validation.error.issues[0];
            return next(new ValidationError(firstError?.message || "Itinerary validation failed", firstError?.path?.[0]));
        }
        try {
            const { destination, days, ...context } = validation.data;
            const itinerary = await this.itineraryService.generateSmartItinerary(destination, days, context, req.user);
            res.status(200).json(itinerary)
        } catch (error) {
            next(error)
        }
    }
}