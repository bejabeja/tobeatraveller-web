import { describe, it, expect, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));

import { createRequireRole } from '../../middlewares/requireRole.js';
import { AuthError } from '../../errors/AuthError.js';
import { ForbiddenError } from '../../errors/ForbiddenError.js';

const run = async ({ user, currentUser, getUserById = vi.fn().mockResolvedValue(currentUser) }, ...roles) => {
    const req = user === undefined ? {} : { user };
    const next = vi.fn();
    await createRequireRole(getUserById)(...roles)(req, {}, next);
    return { req, next, getUserById };
};

describe('requireRole()', () => {
    it('calls next() with no arguments when the user currently has one of the allowed roles', async () => {
        const { next } = await run({ user: { id: 'u1', role: 'admin' }, currentUser: { role: 'admin' } }, 'admin', 'superadmin');

        expect(next).toHaveBeenCalledWith();
    });

    it('calls next() with a ForbiddenError when the user role is not allowed', async () => {
        const { next } = await run({ user: { id: 'u1', role: 'user' }, currentUser: { role: 'user' } }, 'admin', 'superadmin');

        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });

    it('calls next() with a ForbiddenError when there is no authenticated user', async () => {
        const { next, getUserById } = await run({ user: undefined }, 'admin');

        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
        expect(getUserById).not.toHaveBeenCalled();
    });

    // Regression: the role came from the access token, so someone demoted kept their staff
    // powers until it expired, up to an hour.
    it('turns away someone whose token still says admin after they were demoted', async () => {
        const { next } = await run({ user: { id: 'u1', role: 'admin' }, currentUser: { role: 'user' } }, 'admin');

        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });

    it('turns away a token of an account that no longer exists', async () => {
        const { next } = await run({ user: { id: 'u1', role: 'admin' }, currentUser: null }, 'admin');

        expect(next).toHaveBeenCalledWith(expect.any(AuthError));
    });

    it('puts the current role on the request for what is checked next', async () => {
        const { req } = await run({ user: { id: 'u1', role: 'admin' }, currentUser: { role: 'superadmin' } }, 'admin', 'superadmin');

        expect(req.user.role).toBe('superadmin');
    });

    it('passes on a failure to read the user instead of letting them through', async () => {
        const failure = new Error('db down');
        const { next } = await run({ user: { id: 'u1', role: 'admin' }, getUserById: vi.fn().mockRejectedValue(failure) }, 'admin');

        expect(next).toHaveBeenCalledWith(failure);
    });
});
