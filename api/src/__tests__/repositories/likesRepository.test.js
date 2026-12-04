import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));
vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { LikesRepository } from '../../repositories/likesRepository.js';

describe('LikesRepository counter', () => {
    const repository = new LikesRepository();

    beforeEach(() => client.query.mockReset());

    // Regression: a double tap hit ON CONFLICT DO NOTHING and the counter still went up (+2 for
    // one like), and the like and the counter were two statements that could part ways on failure.
    it('adds the like and moves the counter by how many likes were really added, in one statement', async () => {
        client.query.mockResolvedValue({ rowCount: 1 });

        await repository.addLike('trip-1', 'user-1');

        expect(client.query).toHaveBeenCalledTimes(1);
        const [query] = client.query.mock.calls[0];
        expect(query).toMatch(/ON CONFLICT .* DO NOTHING/s);
        expect(query).toMatch(/likes_count \+ \(SELECT COUNT\(\*\) FROM added\)/);
    });

    it('removes the like and lowers the counter by how many were really removed, in one statement', async () => {
        client.query.mockResolvedValue({ rowCount: 1 });

        await repository.removeLike('trip-1', 'user-1');

        expect(client.query).toHaveBeenCalledTimes(1);
        expect(client.query.mock.calls[0][0]).toMatch(/GREATEST\(likes_count - \(SELECT COUNT\(\*\) FROM removed\), 0\)/);
    });
});
