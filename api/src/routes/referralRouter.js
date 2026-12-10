import { Router } from "express";
import { ReferralController } from "../controllers/referralController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { requireCronSecret } from "../middlewares/requireCronSecret.js";
import { requireRole } from "../middlewares/requireRole.js";
import { ItineraryRepository } from "../repositories/itineraryRepository.js";
import { NotificationsRepository } from "../repositories/notificationsRepository.js";
import { PushTokensRepository } from "../repositories/pushTokensRepository.js";
import { ReferralRepository } from "../repositories/referralRepository.js";
import { UserRepository } from "../repositories/userRepository.js";
import { EmailService } from "../services/emailService.js";
import { NotificationsService } from "../services/notificationsService.js";
import { PushNotificationsService } from "../services/pushNotificationsService.js";
import { auditLogService } from "../services/sharedAuditLogService.js";
import { ReferralService } from "../services/referralService.js";
import { STAFF_ROLES } from "../utils/roles.js";

export const createReferralRouter = () => {
    const router = Router();

    const referralRepository = new ReferralRepository();
    const userRepository = new UserRepository();
    const pushNotificationsService = new PushNotificationsService(new PushTokensRepository(), userRepository, new ItineraryRepository());
    const notificationsService = new NotificationsService(new NotificationsRepository(), pushNotificationsService);
    const referralService = new ReferralService(referralRepository, userRepository, auditLogService, notificationsService, new EmailService());
    const referralController = new ReferralController(referralService);
    const staffOnly = requireRole(...STAFF_ROLES);

    router.get("/me", authenticate, referralController.getMyReferralInfo.bind(referralController));
    router.get("/admin/overview", authenticate, staffOnly, referralController.getAdminOverview.bind(referralController));
    router.get("/scheduled-purge", requireCronSecret, referralController.purgeRetiredCodesScheduled.bind(referralController));
    router.get("/scheduled-settle", requireCronSecret, referralController.settlePendingRewardsScheduled.bind(referralController));

    return router;
};
