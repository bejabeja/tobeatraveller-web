import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserById } = vi.hoisted(() => ({ getUserById: vi.fn() }));
vi.mock('../../repositories/userRepository.js', () => ({ UserRepository: class { getUserById = getUserById; } }));

const { ForbiddenError } = await import('../../errors/ForbiddenError.js');
const { createEmailPreviewRouter } = await import('../../routes/emailPreviewRouter.js');

const [, requireSuperadmin, showEmails] = createEmailPreviewRouter().stack[0].route.stack.map((layer) => layer.handle);

const enterAs = async (role) => {
    getUserById.mockResolvedValue({ id: 'u1', role });
    const next = vi.fn();
    await requireSuperadmin({ user: { id: 'u1' } }, {}, next);
    return next;
};

describe('GET /email-previews', () => {
    beforeEach(() => vi.clearAllMocks());

    it.each(['user', 'admin'])('is closed to the role %s', async (role) => {
        expect(await enterAs(role)).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });

    it('is open to a superadmin', async () => {
        expect(await enterAs('superadmin')).toHaveBeenCalledWith();
    });

    it('answers with the emails in the language asked for', () => {
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        showEmails({ query: { language: 'fr' } }, res, vi.fn());

        const { emails } = res.json.mock.calls[0][0];
        expect(emails[0]).toEqual({ id: 'welcome', subject: expect.any(String), html: expect.stringContaining('lang="fr"') });
    });
});
