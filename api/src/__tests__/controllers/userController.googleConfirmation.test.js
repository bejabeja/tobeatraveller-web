import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config/config.js', () => ({ default: { jwtSecret: 'test-secret' } }));

import { UserController } from '../../controllers/userController.js';
import { ValidationError } from '../../errors/ValidationError.js';
import { signGoogleIdentityConfirmation } from '../../utils/googleSignInTokens.js';

const CONFIRMED_COOKIE = 'google_identity_confirmed';

const makeRes = () => {
    const res = { status: vi.fn(), json: vi.fn(), setHeader: vi.fn() };
    res.status.mockReturnValue(res);
    return res;
};
const requestFrom = (userId, cookies = {}, body = {}) => ({ user: { id: userId }, cookies, body, headers: {} });

describe('UserController, for an account confirmed with Google instead of a password', () => {
    let userService;
    let controller;

    beforeEach(() => {
        userService = {
            deleteUser: vi.fn().mockResolvedValue({ user: { avatarUrl: null }, imagePublicIds: [] }),
            exportUserData: vi.fn().mockResolvedValue({ profile: {} }),
        };
        controller = new UserController(userService, { deleteImage: vi.fn() }, {});
    });

    it('deletes the account without the password once its owner confirmed with Google', async () => {
        const next = vi.fn();
        const cookies = { [CONFIRMED_COOKIE]: signGoogleIdentityConfirmation({ userId: 'user-1' }) };

        await controller.deleteUserMe(requestFrom('user-1', cookies), makeRes(), next);

        expect(next).not.toHaveBeenCalled();
        expect(userService.deleteUser).toHaveBeenCalledWith('user-1', { id: 'user-1' }, expect.anything(), undefined, { confirmedWithGoogle: true });
    });

    it('gives the data without the password once its owner confirmed with Google', async () => {
        const cookies = { [CONFIRMED_COOKIE]: signGoogleIdentityConfirmation({ userId: 'user-1' }) };

        await controller.exportMyData(requestFrom('user-1', cookies), makeRes(), vi.fn());

        expect(userService.exportUserData).toHaveBeenCalledWith('user-1', { id: 'user-1' }, expect.anything(), undefined, { confirmedWithGoogle: true });
    });

    // Regression guard: someone signed in as another account must not be able to use the confirmation.
    it('asks for the password when the confirmation was for another account', async () => {
        const next = vi.fn();
        const cookies = { [CONFIRMED_COOKIE]: signGoogleIdentityConfirmation({ userId: 'user-2' }) };

        await controller.deleteUserMe(requestFrom('user-1', cookies), makeRes(), next);

        expect(next).toHaveBeenCalledWith(expect.any(ValidationError));
        expect(userService.deleteUser).not.toHaveBeenCalled();
    });

    it('still takes the password as before', async () => {
        await controller.deleteUserMe(requestFrom('user-1', {}, { currentPassword: 'secret' }), makeRes(), vi.fn());

        expect(userService.deleteUser).toHaveBeenCalledWith('user-1', { id: 'user-1' }, expect.anything(), 'secret', { confirmedWithGoogle: false });
    });
});
