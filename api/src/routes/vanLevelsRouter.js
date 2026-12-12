import { Router } from "express";
import { VanLevelsController } from "../controllers/vanLevelsController.js";
import { VanLevelsRepository } from "../repositories/vanLevelsRepository.js";
import { VanLevelsService } from "../services/vanLevelsService.js";

export const createVanLevelsRouter = () => {
    const router = Router();

    const vanLevelsController = new VanLevelsController(new VanLevelsService(new VanLevelsRepository()));

    router.get('/', vanLevelsController.getLevels.bind(vanLevelsController));
    router.patch('/', vanLevelsController.updateLevels.bind(vanLevelsController));

    return router;
};
