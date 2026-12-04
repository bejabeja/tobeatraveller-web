import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserController } from '../../controllers/userController.js';

const makeRes = () => {
    const res = { status: vi.fn(), json: vi.fn() };
    res.status.mockReturnValue(res);
    return res;
};

const OLD_AVATAR_URL = 'https://res.cloudinary.com/demo/image/upload/v1/avatars/old-avatar.jpg';

describe('UserController.updateUserMe() with a new avatar', () => {
    let userService;
    let cloudinaryService;
    let controller;
    const request = () => ({ user: { id: 'user-1' }, body: { user: JSON.stringify({ username: "jane", location: null, name: null, about: null, bio: null }) }, file: { size: 1000, buffer: Buffer.from('x') }, headers: {} });

    beforeEach(() => {
        userService = {
            getUserForAuth: vi.fn().mockResolvedValue({ avatarUrl: OLD_AVATAR_URL }),
            updateUser: vi.fn().mockResolvedValue({ id: 'user-1' }),
        };
        cloudinaryService = {
            uploadImageFromBuffer: vi.fn().mockResolvedValue({ secure_url: 'https://res.cloudinary.com/demo/new.jpg', public_id: 'avatars/new' }),
            deleteImage: vi.fn().mockResolvedValue(undefined),
        };
        controller = new UserController(userService, cloudinaryService, {});
    });

    it('deletes the old picture once the new one is saved', async () => {
        await controller.updateUserMe(request(), makeRes(), vi.fn());

        expect(userService.updateUser).toHaveBeenCalledWith('user-1', expect.objectContaining({ avatarUrl: 'https://res.cloudinary.com/demo/new.jpg' }), expect.anything());
        expect(cloudinaryService.deleteImage).toHaveBeenCalledTimes(1);
        expect(cloudinaryService.deleteImage).not.toHaveBeenCalledWith('avatars/new');
    });

    // Regression: the old picture was deleted before the upload, so a failed upload left the
    // profile pointing at an image that no longer existed.
    it('keeps the old picture when the upload fails', async () => {
        cloudinaryService.uploadImageFromBuffer.mockRejectedValue(new Error('cloudinary down'));
        const next = vi.fn();

        await controller.updateUserMe(request(), makeRes(), next);

        expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('keeps the old picture and discards the new one when saving the profile fails', async () => {
        userService.updateUser.mockRejectedValue(new Error('db down'));

        await controller.updateUserMe(request(), makeRes(), vi.fn());

        expect(cloudinaryService.deleteImage).toHaveBeenCalledTimes(1);
        expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('avatars/new');
    });
});
