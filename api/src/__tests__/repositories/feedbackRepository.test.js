import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { FeedbackRepository } from '../../repositories/feedbackRepository.js';

const ROW = {
    id: 'feedback-1', user_id: 'user-1', username: 'jane', kind: 'bug', message: 'The map does not load',
    page: '/explore', device: 'desktop_web', status: 'new', created_at: '2026-12-01T10:00:00Z',
};

describe('FeedbackRepository', () => {
    const repo = new FeedbackRepository();

    beforeEach(() => db.query.mockReset());

    it('saves the message without a page when none is given', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ ...ROW, page: null }] });

        await repo.create({ userId: 'user-1', kind: 'bug', message: 'The map does not load', device: 'desktop_web' });

        const [, params] = db.query.mock.calls[0];
        expect(params.slice(1)).toEqual(['user-1', 'bug', 'The map does not load', null, 'desktop_web']);
    });

    it('lists one status, newest first, and counts that status only', async () => {
        db.query
            .mockResolvedValueOnce({ rows: [ROW] })
            .mockResolvedValueOnce({ rows: [{ total: 1 }] });

        const page = await repo.findPage({ status: 'new', limit: 20, offset: 40 });

        const [listQuery, listParams] = db.query.mock.calls[0];
        const [countQuery, countParams] = db.query.mock.calls[1];
        expect(listQuery).toContain('WHERE f.status = $1');
        expect(listQuery).toContain('ORDER BY f.created_at DESC');
        expect(listParams).toEqual(['new', 20, 40]);
        expect(countQuery).toContain('WHERE f.status = $1');
        expect(countParams).toEqual(['new']);
        expect(page).toEqual({
            feedback: [{
                id: 'feedback-1', userId: 'user-1', username: 'jane', kind: 'bug', message: 'The map does not load',
                page: '/explore', device: 'desktop_web', status: 'new', createdAt: '2026-12-01T10:00:00Z',
            }],
            totalCount: 1,
        });
    });

    it('lists every status when none is asked for', async () => {
        db.query
            .mockResolvedValueOnce({ rows: [] })
            .mockResolvedValueOnce({ rows: [{ total: 0 }] });

        await repo.findPage({ limit: 20, offset: 0 });

        const [listQuery, listParams] = db.query.mock.calls[0];
        expect(listQuery).not.toContain('WHERE');
        expect(listParams).toEqual([20, 0]);
        expect(db.query.mock.calls[1][1]).toEqual([]);
    });

    it('answers null when the message to update does not exist', async () => {
        db.query.mockResolvedValueOnce({ rows: [] });

        await expect(repo.updateStatus('missing', 'seen')).resolves.toBeNull();
        expect(db.query.mock.calls[0][1]).toEqual(['missing', 'seen']);
    });

    it('reads only the messages of the given person', async () => {
        db.query.mockResolvedValueOnce({ rows: [ROW] });

        await repo.findByUserId('user-1');

        const [query, params] = db.query.mock.calls[0];
        expect(query).toContain('WHERE user_id = $1');
        expect(params).toEqual(['user-1']);
    });

    it('deletes by age in months and says how many went', async () => {
        db.query.mockResolvedValueOnce({ rowCount: 3 });

        await expect(repo.deleteOlderThan(24)).resolves.toBe(3);
        expect(db.query.mock.calls[0][0]).toContain('make_interval(months => $1)');
        expect(db.query.mock.calls[0][1]).toEqual([24]);
    });
});
