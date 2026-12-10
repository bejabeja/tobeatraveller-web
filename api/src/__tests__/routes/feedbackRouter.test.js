import express from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const feedbackService = vi.hoisted(() => ({
    sendFeedback: vi.fn(),
    listFeedback: vi.fn(),
    updateStatus: vi.fn(),
    purgeExpired: vi.fn(),
}));
const ROLE_BY_USER = vi.hoisted(() => ({ 'member-1': 'user', 'staff-1': 'admin' }));

vi.mock('../../services/feedbackService.js', () => ({
    FeedbackService: vi.fn(function FeedbackService() { return feedbackService; }),
}));
vi.mock('../../repositories/userRepository.js', () => ({
    UserRepository: vi.fn(function UserRepository() {
        return { getUserById: async (id) => (ROLE_BY_USER[id] ? { id, role: ROLE_BY_USER[id] } : null) };
    }),
}));
vi.mock('../../middlewares/authenticate.js', () => ({
    authenticate: (req, res, next) => {
        const userId = req.headers['x-test-user'];
        if (!userId) return next(Object.assign(new Error('Unauthorized'), { statusCode: 401 }));
        req.user = { id: userId };
        return next();
    },
}));
vi.mock('../../middlewares/feedbackRateLimit.js', () => ({
    perUserFeedbackRateLimit: (req, res, next) => next(),
}));
vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));

import { createFeedbackRouter } from '../../routes/feedbackRouter.js';

describe('/feedback', () => {
    let server;
    let baseUrl;

    const request = (method, path, userId, body) => fetch(`${baseUrl}/feedback${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(userId ? { 'x-test-user': userId } : {}) },
        body: body ? JSON.stringify(body) : undefined,
    });

    beforeAll(async () => {
        const app = express();
        app.use(express.json());
        app.use('/feedback', createFeedbackRouter());
        app.use((error, req, res, next) => res.status(error.statusCode ?? 500).json({ message: error.message }));
        server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    afterAll(() => new Promise((resolve) => server.close(resolve)));

    beforeEach(() => {
        vi.clearAllMocks();
        feedbackService.sendFeedback.mockResolvedValue({ id: 'feedback-1' });
        feedbackService.listFeedback.mockResolvedValue({ feedback: [], totalCount: 0 });
        feedbackService.updateStatus.mockResolvedValue({ id: 'feedback-1', status: 'seen' });
    });

    it('takes a message from any member', async () => {
        const response = await request('POST', '/', 'member-1', { kind: 'wish', message: 'Offline maps' });

        expect(response.status).toBe(201);
        expect(feedbackService.sendFeedback).toHaveBeenCalledWith(
            { id: 'member-1' }, { kind: 'wish', message: 'Offline maps' }, expect.any(Object)
        );
    });

    it('takes nothing without a session', async () => {
        const response = await request('POST', '/', null, { kind: 'wish', message: 'Offline maps' });

        expect(response.status).toBe(401);
        expect(feedbackService.sendFeedback).not.toHaveBeenCalled();
    });

    it('rejects a message too short to say anything, before saving it', async () => {
        const response = await request('POST', '/', 'member-1', { kind: 'bug', message: '  a ' });

        expect(response.status).toBe(400);
        expect(feedbackService.sendFeedback).not.toHaveBeenCalled();
    });

    it('does not show what others wrote to a member', async () => {
        const response = await request('GET', '/', 'member-1');

        expect(response.status).toBe(403);
        expect(feedbackService.listFeedback).not.toHaveBeenCalled();
    });

    it('does not let a member change the status of a message', async () => {
        const response = await request('PATCH', '/feedback-1', 'member-1', { status: 'done' });

        expect(response.status).toBe(403);
        expect(feedbackService.updateStatus).not.toHaveBeenCalled();
    });

    it('shows the team the messages of one status', async () => {
        const response = await request('GET', '/?status=new&limit=10&offset=20', 'staff-1');

        expect(response.status).toBe(200);
        expect(feedbackService.listFeedback).toHaveBeenCalledWith({ status: 'new', limit: 10, offset: 20 });
    });

    it('lets the team mark a message as seen', async () => {
        const response = await request('PATCH', '/feedback-1', 'staff-1', { status: 'seen' });

        expect(response.status).toBe(200);
        expect(feedbackService.updateStatus).toHaveBeenCalledWith('feedback-1', expect.objectContaining({ id: 'staff-1' }), { status: 'seen' });
    });

    it('does not run the purge without the cron secret', async () => {
        const response = await request('GET', '/scheduled-purge', 'staff-1');

        expect(response.status).not.toBe(200);
        expect(feedbackService.purgeExpired).not.toHaveBeenCalled();
    });
});
