import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { setTokenStorage } from '../../utils/tokenStorage.js';
import { MARK_ALL_READ, openNotifications, readAllNotifications, readNotification } from '../../store/notifications/notificationsActions.js';
import { notificationsReducer } from '../../store/notifications/notificationsReducer.js';

const NOTIFICATION = { id: 'n1', isRead: false };
let calls;

// Runs thunks like redux-thunk does, so a thunk dispatching another one waits for it.
const dispatch = (action) => (typeof action === 'function' ? action(dispatch) : action);

const respond = (unreadCount) => {
    global.fetch = vi.fn(async (url, options = {}) => {
        const path = new URL(url).pathname;
        calls.push(`${options.method ?? 'GET'} ${path}`);
        if (path.endsWith('/unread-count')) return { ok: true, json: async () => ({ count: unreadCount }) };
        if (path.endsWith('/read')) return { ok: true, json: async () => ({}) };
        return { ok: true, json: async () => ({ notifications: [NOTIFICATION], totalPages: 1, currentPage: 1 }) };
    });
};

beforeEach(() => {
    setApiUrl('http://api.test');
    setTokenStorage({ getItem: async () => 'token', setItem: async () => {}, removeItem: async () => {} });
    calls = [];
});

describe('openNotifications', () => {
    // Regression: marking as read could finish before the list loaded, and
    // then none showed as new.
    it('loads the list before marking it as seen', async () => {
        respond(1);

        await dispatch(openNotifications());

        const markedAt = calls.indexOf('PATCH /notifications/read');
        expect(markedAt).toBeGreaterThan(calls.indexOf('GET /notifications'));
    });

    it('marks nothing when nothing was unread', async () => {
        respond(0);

        await dispatch(openNotifications());

        expect(calls).not.toContain('PATCH /notifications/read');
    });
});

describe('notificationsReducer on marking all as read', () => {
    // Regression: the list on screen turned read at once, so opening it
    // never showed which were new.
    it('clears the count but keeps showing which were new', () => {
        const state = notificationsReducer({ data: [NOTIFICATION], unreadCount: 1 }, { type: MARK_ALL_READ });

        expect(state.unreadCount).toBe(0);
        expect(state.data[0].isRead).toBe(false);
    });
});

describe('marking as read from the list', () => {
    const LIST = { data: [NOTIFICATION, { id: 'n2', isRead: false }], unreadCount: 2 };
    const run = async (thunk) => {
        let state = LIST;
        const result = await thunk((action) => { state = notificationsReducer(state, action); });
        return { state, result };
    };

    it('marks only the one that was opened', async () => {
        respond(2);

        const { state } = await run(readNotification('n1'));

        expect(calls).toEqual(['PATCH /notifications/n1/read']);
        expect(state.data.map(({ isRead }) => isRead)).toEqual([true, false]);
        expect(state.unreadCount).toBe(1);
    });

    it('marks them all on screen when asked to', async () => {
        respond(2);

        const { state } = await run(readAllNotifications());

        expect(state.data.every(({ isRead }) => isRead)).toBe(true);
        expect(state.unreadCount).toBe(0);
    });

    it('leaves them as new and says so when it could not', async () => {
        global.fetch = vi.fn().mockRejectedValue(new Error('down'));

        const { state, result } = await run(readAllNotifications());

        expect(result).toBe(false);
        expect(state).toBe(LIST);
    });
});
