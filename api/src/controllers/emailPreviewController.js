import { resolveLanguage } from '../utils/languages.js';

export class EmailPreviewController {
    constructor(emailPreviewService) {
        this.emailPreviewService = emailPreviewService;
    }

    getAll(req, res, next) {
        try {
            const emails = this.emailPreviewService.getAll(resolveLanguage(req.query.language));
            return res.status(200).json({ emails });
        } catch (error) {
            next(error);
        }
    }
}
