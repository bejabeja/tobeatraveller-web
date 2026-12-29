import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('web-push', () => ({ sendNotification: vi.fn() }));
vi.mock('../../config/config.js', () => ({ default: { webPushPublicKey: 'public', webPushPrivateKey: 'private' } }));
vi.mock('../../utils/logger.js', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

import { sendNotification } from 'web-push';
import { sendWebPush } from '../../services/webPushClient.js';

const browser = { token: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'key', auth: 'secret' } };
const payload = { title: 'Mantenimiento', body: 'Algo vence pronto', path: '/vehicle' };

describe('sendWebPush()', () => {
    beforeEach(() => {
        sendNotification.mockReset();
    });

    it('sends the push encrypted for that browser and signed with our keys', async () => {
        sendNotification.mockResolvedValue({ statusCode: 201 });

        expect(await sendWebPush(browser, payload)).toBe(true);

        expect(sendNotification).toHaveBeenCalledWith(
            { endpoint: browser.token, keys: browser.keys },
            JSON.stringify(payload),
            expect.objectContaining({ vapidDetails: expect.objectContaining({ publicKey: 'public', privateKey: 'private' }) })
        );
    });

    it.each([404, 410])('says the browser is gone when its service answers %i', async (statusCode) => {
        sendNotification.mockRejectedValue(Object.assign(new Error('gone'), { statusCode }));

        expect(await sendWebPush(browser, payload)).toBe(false);
    });

    it('keeps the browser when the push fails for another reason', async () => {
        sendNotification.mockRejectedValue(Object.assign(new Error('busy'), { statusCode: 503 }));

        expect(await sendWebPush(browser, payload)).toBe(true);
    });
});
