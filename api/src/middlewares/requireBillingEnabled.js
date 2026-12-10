import { ForbiddenError } from '../errors/ForbiddenError.js';
import { isBillingEnabled } from '../utils/entitlements.js';

export const BILLING_DISABLED_FIELD = 'billingDisabled';

export const requireBillingEnabled = (req, res, next) => {
    if (!isBillingEnabled()) {
        return next(new ForbiddenError('Premium plans are not available yet', BILLING_DISABLED_FIELD));
    }
    next();
};
