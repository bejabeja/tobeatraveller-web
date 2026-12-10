import { Router } from "express";
import { FeedbackController } from "../controllers/feedbackController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { perUserFeedbackRateLimit } from "../middlewares/feedbackRateLimit.js";
import { requireCronSecret } from "../middlewares/requireCronSecret.js";
import { requireRole } from "../middlewares/requireRole.js";
import { FeedbackRepository } from "../repositories/feedbackRepository.js";
import { FeedbackService } from "../services/feedbackService.js";
import { auditLogService } from "../services/sharedAuditLogService.js";
import { STAFF_ROLES } from "../utils/roles.js";

export const createFeedbackRouter = () => {
    const router = Router();

    const feedbackController = new FeedbackController(new FeedbackService(new FeedbackRepository(), auditLogService));
    const staffOnly = requireRole(...STAFF_ROLES);

    router.get("/scheduled-purge", requireCronSecret, feedbackController.purgeScheduled.bind(feedbackController));
    router.post("/", authenticate, perUserFeedbackRateLimit, feedbackController.sendFeedback.bind(feedbackController));
    router.get("/", authenticate, staffOnly, feedbackController.listFeedback.bind(feedbackController));
    router.patch("/:feedbackId", authenticate, staffOnly, feedbackController.updateStatus.bind(feedbackController));

    return router;
};
