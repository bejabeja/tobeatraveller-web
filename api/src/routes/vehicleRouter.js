import { Router } from "express";
import { VehicleController } from "../controllers/vehicleController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { requireCronSecret } from "../middlewares/requireCronSecret.js";
import { ItineraryRepository } from "../repositories/itineraryRepository.js";
import { NotificationsRepository } from "../repositories/notificationsRepository.js";
import { PushTokensRepository } from "../repositories/pushTokensRepository.js";
import { UserRepository } from "../repositories/userRepository.js";
import { VehicleRepository } from "../repositories/vehicleRepository.js";
import { MaintenanceRemindersService } from "../services/maintenanceRemindersService.js";
import { NotificationsService } from "../services/notificationsService.js";
import { PushNotificationsService } from "../services/pushNotificationsService.js";
import { VehicleService } from "../services/vehicleService.js";

export const createVehicleRouter = () => {
    const router = Router();

    const vehicleRepository = new VehicleRepository();
    const pushNotificationsService = new PushNotificationsService(new PushTokensRepository(), new UserRepository(), new ItineraryRepository());
    const notificationsService = new NotificationsService(new NotificationsRepository(), pushNotificationsService);
    const vehicleController = new VehicleController(
        new VehicleService(vehicleRepository),
        new MaintenanceRemindersService(vehicleRepository, notificationsService),
    );

    // Triggered by Vercel Cron with its shared secret instead of a user's session, so it sits
    // before the authentication every other route needs.
    router.get('/scheduled-remind', requireCronSecret, vehicleController.sendRemindersScheduled.bind(vehicleController));
    router.use(authenticate);

    router.get('/', vehicleController.getVehicle.bind(vehicleController));
    router.put('/', vehicleController.saveProfile.bind(vehicleController));
    router.post('/reminders', vehicleController.createReminder.bind(vehicleController));
    router.put('/reminders/:id', vehicleController.updateReminder.bind(vehicleController));
    router.post('/reminders/:id/done', vehicleController.completeReminder.bind(vehicleController));
    router.delete('/reminders/:id', vehicleController.deleteReminder.bind(vehicleController));

    return router;
};
