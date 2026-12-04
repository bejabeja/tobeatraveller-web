import { describe, it, expect, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { CommentsRepository } from '../../repositories/commentsRepository.js';

describe('CommentsRepository.addComment()', () => {
    const repo = new CommentsRepository();

    // Regression coverage: addComment used to INSERT ... RETURNING * with no join to
    // users, so the comment it handed back to the controller had `user.username`
    // undefined until the page refetched comments (which does join). Callers that
    // render this return value directly (optimistic inserts on web and mobile) showed
    // a blank "@" and a blank avatar right after posting.
    it('returns a comment with the poster\'s username, not just their id', async () => {
        client.query.mockResolvedValueOnce({
            rows: [{ id: 'mock-uuid', content: 'Nice trip!', user_id: 'u1', username: 'jane', itinerary_id: 'itin-1', created_at: new Date() }],
        });

        const comment = await repo.addComment('u1', 'itin-1', 'Nice trip!');

        expect(comment.user).toEqual({ id: 'u1', username: 'jane' });
    });
});

describe('CommentsRepository counter', () => {
    const repo = new CommentsRepository();

    // Regression: the comment and its counter were two statements, so a failure between them left
    // the counter out of step with the comments for good.
    it.each([
        ['adding', () => repo.addComment('u1', 'itin-1', 'Hi')],
        ['deleting', () => repo.deleteComment('c1')],
        ['hiding', () => repo.hideForModeration('c1')],
        ['restoring', () => repo.restoreAfterModeration('c1')],
    ])('changes the comment and the counter in one statement when %s', async (_case, action) => {
        client.query.mockReset();
        client.query.mockResolvedValue({ rows: [{ id: 'c1', user_id: 'u1', username: 'jane', content: 'Hi', created_at: new Date() }], rowCount: 1 });

        await action();

        expect(client.query).toHaveBeenCalledTimes(1);
        expect(client.query.mock.calls[0][0]).toMatch(/comments_count/);
    });
});

describe('CommentsRepository.getCommentById()', () => {
    const repo = new CommentsRepository();

    it('returns null when the comment does not exist, without throwing', async () => {
        client.query.mockResolvedValue({ rows: [] });

        await expect(repo.getCommentById('nonexistent')).resolves.toBeNull();
    });

    it('returns a mapped Comment when the row exists', async () => {
        client.query.mockResolvedValue({
            rows: [{ id: 'c1', content: 'Nice trip!', user_id: 'u1', username: 'jane', itinerary_id: 'itin-1', created_at: new Date() }],
        });

        const comment = await repo.getCommentById('c1');

        expect(comment.id).toBe('c1');
        expect(comment.user).toEqual({ id: 'u1', username: 'jane' });
    });
});
