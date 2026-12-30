import { Router } from "express";
import config from "../config/config.js";
import { SiteVisitsController } from "../controllers/siteVisitsController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { requireRole } from "../middlewares/requireRole.js";
import { UserRepository } from "../repositories/userRepository.js";
import { SiteVisitsService } from "../services/siteVisitsService.js";
import { VercelAnalyticsClient } from "../services/vercelAnalyticsClient.js";
import { STAFF_ROLES } from "../utils/roles.js";

export const createSiteVisitsRouter = () => {
    const router = Router();

    const vercelAnalyticsClient = new VercelAnalyticsClient({
        token: config.vercelAnalyticsToken,
        projectId: config.vercelAnalyticsProjectId,
        teamId: config.vercelAnalyticsTeamId,
    });
    const siteVisitsController = new SiteVisitsController(new SiteVisitsService(vercelAnalyticsClient, new UserRepository()));

    router.get("/", authenticate, requireRole(...STAFF_ROLES), siteVisitsController.getReport.bind(siteVisitsController));

    return router;
};
