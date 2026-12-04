import { AuthError } from '../errors/AuthError.js';
import { ForbiddenError } from '../errors/ForbiddenError.js';
import { UserRepository } from '../repositories/userRepository.js';

// The role is read again from the database instead of trusted from the access token, which
// lives up to an hour: a staff member demoted or deleted in that time must lose the access
// at once. The fresh role also replaces the token's on the request, so what the handlers
// check next (who may act on a staff account) is current too.
export const createRequireRole = (getUserById) => (...allowedRoles) => async (req, res, next) => {
    if (!req.user?.id) {
        return next(new ForbiddenError('Forbidden: insufficient permissions'));
    }
    try {
        const currentUser = await getUserById(req.user.id);
        if (!currentUser) return next(new AuthError('Unauthorized'));
        req.user.role = currentUser.role;
    } catch (error) {
        return next(error);
    }
    if (!allowedRoles.includes(req.user.role)) {
        return next(new ForbiddenError('Forbidden: insufficient permissions'));
    }
    next();
};

const userRepository = new UserRepository();

export const requireRole = createRequireRole((id) => userRepository.getUserById(id));
