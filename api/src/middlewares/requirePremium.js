import { ForbiddenError } from '../errors/ForbiddenError.js';
import { isBillingEnabled } from '../utils/entitlements.js';
import { STAFF_ROLES } from '../utils/roles.js';

export const requirePremium = (userRepository) => async (req, res, next) => {
    if (!isBillingEnabled() || STAFF_ROLES.includes(req.user?.role)) {
        return next();
    }

    const user = await userRepository.getUserById(req.user?.id);
    if (!user?.isPremium()) {
        return next(new ForbiddenError('This feature requires a premium subscription'));
    }

    next();
};
