import { Router } from 'express';
import { EmailPreviewController } from '../controllers/emailPreviewController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireRole } from '../middlewares/requireRole.js';
import { EmailPreviewService } from '../services/emailPreviewService.js';
import { ROLES } from '../utils/roles.js';

export const createEmailPreviewRouter = () => {
    const router = Router();
    const emailPreviewController = new EmailPreviewController(new EmailPreviewService());

    router.get('/', authenticate, requireRole(ROLES.SUPERADMIN), emailPreviewController.getAll.bind(emailPreviewController));

    return router;
};
