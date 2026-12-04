import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assertNotBlockedWith } from '../../utils/blockAccess.js';

const OWNER = 'owner-1';
const VIEWER = 'viewer-1';

describe('assertNotBlockedWith()', () => {
    let blocksRepository;

    beforeEach(() => {
        blocksRepository = { isBlockedEitherWay: vi.fn().mockResolvedValue(true) };
    });

    it('answers not found, not forbidden, when either of them blocked the other', async () => {
        await expect(assertNotBlockedWith(blocksRepository, VIEWER, OWNER, 'User not found'))
            .rejects.toMatchObject({ statusCode: 404, message: 'User not found' });
        expect(blocksRepository.isBlockedEitherWay).toHaveBeenCalledWith(VIEWER, OWNER);
    });

    it('never blocks the owner from their own things, nor asks the database', async () => {
        await expect(assertNotBlockedWith(blocksRepository, OWNER, OWNER, 'x')).resolves.toBeUndefined();
        expect(blocksRepository.isBlockedEitherWay).not.toHaveBeenCalled();
    });

    it('lets an anonymous visitor through without asking the database', async () => {
        await expect(assertNotBlockedWith(blocksRepository, null, OWNER, 'x')).resolves.toBeUndefined();
        expect(blocksRepository.isBlockedEitherWay).not.toHaveBeenCalled();
    });

    it('lets through who has no block with the owner', async () => {
        blocksRepository.isBlockedEitherWay.mockResolvedValue(false);

        await expect(assertNotBlockedWith(blocksRepository, VIEWER, OWNER, 'x')).resolves.toBeUndefined();
    });
});
