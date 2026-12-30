import { Router } from "express";
import { ItinerariesController } from "../controllers/itinerariesController.js";
import { ItineraryController } from "../controllers/itineraryController.js";
import { upload } from "../middlewares/uploadImage.js";
import { authenticate, optionalAuthenticate } from "../middlewares/authenticate.js";
import { globalAiRateLimit, perUserAiRateLimit } from "../middlewares/aiGenerationRateLimit.js";
import { requirePremium } from "../middlewares/requirePremium.js";
import { BlocksRepository } from "../repositories/blocksRepository.js";
import { PlacesRepository } from "../repositories/placesRepository.js";
import { ItineraryRepository } from "../repositories/itineraryRepository.js";
import { ItineraryRoadsRepository } from "../repositories/itineraryRoadsRepository.js";
import { ItineraryTranslationRepository } from "../repositories/itineraryTranslationRepository.js";
import { BadgeRepository } from "../repositories/badgeRepository.js";
import { NotificationsRepository } from "../repositories/notificationsRepository.js";
import { ReferralRepository } from "../repositories/referralRepository.js";
import { UserRepository } from "../repositories/userRepository.js";
import { AIService } from "../services/AIService.js";
import { BadgeService } from "../services/badgeService.js";
import { auditLogService } from "../services/sharedAuditLogService.js";
import { CloudinaryService } from "../services/cloudinaryService.js";
import { EmailService } from "../services/emailService.js";
import { GeoapifyService } from "../services/geoapifyService.js";
import { ItineraryRoadsService } from "../services/itineraryRoadsService.js";
import { ItineraryService } from "../services/itineraryService.js";
import { ItinerariesService } from "../services/itinerariesService.js";
import { ItineraryTranslationService } from "../services/itineraryTranslationService.js";
import { NotificationsService } from "../services/notificationsService.js";
import { PushTokensRepository } from "../repositories/pushTokensRepository.js";
import { PushNotificationsService } from "../services/pushNotificationsService.js";
import { ReferralService } from "../services/referralService.js";
import { DestinationPhotoService } from "../services/destinationPhotoService.js";
import { WikidataPlacesService } from "../services/wikidataPlacesService.js";
import { publicCache } from "../middlewares/publicCache.js";

const SLOW_CHANGING_CACHE_SECONDS = 300;
const FAST_CHANGING_CACHE_SECONDS = 60;

export const createItinerariesRouter = () => {
    const router = Router();

    const itinerariesRepository = new ItineraryRepository();
    const placesRepository = new PlacesRepository();
    const userRepository = new UserRepository();
    const referralRepository = new ReferralRepository();
    const notificationsRepository = new NotificationsRepository();
    const cloudinaryService = new CloudinaryService();
    const aiService = new AIService();
    const emailService = new EmailService();
    const pushNotificationsService = new PushNotificationsService(new PushTokensRepository(), userRepository, itinerariesRepository);
    const notificationsService = new NotificationsService(notificationsRepository, pushNotificationsService);
    const referralService = new ReferralService(referralRepository, userRepository, auditLogService, notificationsService, emailService);

    const badgeService = new BadgeService(new BadgeRepository(), notificationsService);
    const blocksRepository = new BlocksRepository();
    const itineraryTranslationService = new ItineraryTranslationService(new ItineraryTranslationRepository());
    const geoapifyService = new GeoapifyService();
    const itineraryService = new ItineraryService(itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService, auditLogService, referralService, badgeService, blocksRepository, geoapifyService, itineraryTranslationService, new DestinationPhotoService(), new WikidataPlacesService());
    const itineraryRoadsService = new ItineraryRoadsService(itinerariesRepository, placesRepository, blocksRepository, new ItineraryRoadsRepository(), geoapifyService);
    const itinerariesService = new ItinerariesService(itinerariesRepository, userRepository, placesRepository, blocksRepository, itineraryTranslationService);

    const itineraryController = new ItineraryController(itineraryService, itineraryRoadsService);
    const itinerariesController = new ItinerariesController(itinerariesService);

    // ── Listing & filtering (specific routes must come before /:id) ───────────
    // The same for everyone, so the CDN keeps them instead of asking the database on every visit.
    router.get("/stats",        publicCache(SLOW_CHANGING_CACHE_SECONDS), itinerariesController.getStats.bind(itinerariesController));
    router.get("/destinations", publicCache(SLOW_CHANGING_CACHE_SECONDS), itinerariesController.getDestinations.bind(itinerariesController));
    router.get("/countries",    publicCache(SLOW_CHANGING_CACHE_SECONDS), itinerariesController.getCountries.bind(itinerariesController));
    router.get("/places-in-bounds", publicCache(FAST_CHANGING_CACHE_SECONDS), itinerariesController.getPlacesInBounds.bind(itinerariesController));
    router.get("/featured",     publicCache(FAST_CHANGING_CACHE_SECONDS, { variesByLanguage: true }), itinerariesController.featuredItineraries.bind(itinerariesController));
    router.get("/feed",         authenticate, itinerariesController.getFeed.bind(itinerariesController));
    router.get("/mine",         authenticate, itinerariesController.getMyItineraries.bind(itinerariesController));
    router.get("/user/:id",     optionalAuthenticate, itinerariesController.getItinerariesByUserId.bind(itinerariesController));
    router.get("/",             optionalAuthenticate, itinerariesController.filterItinerariesBy.bind(itinerariesController));

    // ── Single itinerary CRUD ─────────────────────────────────────────────────
    router.get("/:id",          optionalAuthenticate, itineraryController.getItineraryById.bind(itineraryController));
    router.get("/:id/roads",    optionalAuthenticate, itineraryController.getRoads.bind(itineraryController));
    router.post("/",            authenticate, upload.fields([{ name: 'file', maxCount: 1 }, { name: 'images', maxCount: 6 }]), itineraryController.createItinerary.bind(itineraryController));
    router.post("/generate-smart", authenticate, requirePremium(userRepository), globalAiRateLimit, perUserAiRateLimit, itineraryController.generateSmartItinerary.bind(itineraryController));
    router.patch("/:id",        authenticate, upload.fields([{ name: 'file', maxCount: 1 }, { name: 'images', maxCount: 6 }]), itineraryController.updateItinerary.bind(itineraryController));
    router.patch("/:id/visibility", authenticate, itineraryController.updateVisibility.bind(itineraryController));
    router.delete("/:id",       authenticate, itineraryController.deleteItinerary.bind(itineraryController));
    router.post("/:id/clone",   authenticate, itineraryController.cloneItinerary.bind(itineraryController));

    return router;
}
