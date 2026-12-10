import { Router } from "express";
import { LimitPressureController } from "../controllers/limitPressureController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { requireRole } from "../middlewares/requireRole.js";
import { LimitPressureRepository } from "../repositories/limitPressureRepository.js";
import { LimitPressureService } from "../services/limitPressureService.js";
import { STAFF_ROLES } from "../utils/roles.js";

export const createLimitPressureRouter = () => {
    const router = Router();

    const limitPressureController = new LimitPressureController(new LimitPressureService(new LimitPressureRepository()));

    router.get("/", authenticate, requireRole(...STAFF_ROLES), limitPressureController.getReport.bind(limitPressureController));

    return router;
};
