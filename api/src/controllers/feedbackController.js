import { ValidationError } from "../errors/ValidationError.js";
import { FEEDBACK_STATUSES } from "../utils/feedback.js";
import { pageSizeFrom } from "../utils/pagination.js";
import { getRequestContext } from "../utils/requestContext.js";
import { feedbackSchema, feedbackStatusSchema } from "../utils/schemasValidation.js";

const DEFAULT_FEEDBACK_PAGE_SIZE = 20;

export class FeedbackController {
    constructor(feedbackService) {
        this.feedbackService = feedbackService;
    }

    async sendFeedback(req, res, next) {
        const result = feedbackSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.errors[0]?.message || "Invalid feedback", result.error.errors[0]?.path?.[0]));
        }
        try {
            const feedback = await this.feedbackService.sendFeedback(req.user, result.data, getRequestContext(req));
            return res.status(201).json({ message: "Feedback received", feedback });
        } catch (error) {
            next(error);
        }
    }

    async listFeedback(req, res, next) {
        try {
            const status = Object.values(FEEDBACK_STATUSES).includes(req.query.status) ? req.query.status : undefined;
            const limit = pageSizeFrom(req.query.limit, DEFAULT_FEEDBACK_PAGE_SIZE);
            const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
            const page = await this.feedbackService.listFeedback({ status, limit, offset });
            return res.status(200).json(page);
        } catch (error) {
            next(error);
        }
    }

    async updateStatus(req, res, next) {
        const result = feedbackStatusSchema.safeParse(req.body);
        if (!result.success) {
            return next(new ValidationError(result.error.errors[0]?.message || "Invalid status", result.error.errors[0]?.path?.[0]));
        }
        try {
            const feedback = await this.feedbackService.updateStatus(req.params.feedbackId, req.user, result.data);
            return res.status(200).json({ feedback });
        } catch (error) {
            next(error);
        }
    }

    // Hit by Vercel Cron (see vercel.json), authenticated via requireCronSecret instead of a
    // user session, so the retention window of feedback enforces itself.
    async purgeScheduled(req, res, next) {
        try {
            const deletedCount = await this.feedbackService.purgeExpired({ trigger: 'scheduled', actorUsername: 'system-cron' });
            return res.status(200).json({ deletedCount });
        } catch (error) {
            next(error);
        }
    }
}
