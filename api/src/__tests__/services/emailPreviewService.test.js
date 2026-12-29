import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EmailPreviewService } from '../../services/emailPreviewService.js';
import { SUPPORTED_LANGUAGES } from '../../utils/languages.js';

const service = new EmailPreviewService();
const templateNames = readdirSync(new URL('../../emails/templates/', import.meta.url)).map((file) => file.replace('.js', ''));

describe('EmailPreviewService', () => {
    it('shows every email there is, so a new one cannot be left out', () => {
        const shown = new Set(service.getAll('es').map(({ id }) => id.split('_')[0]));

        expect([...shown].sort()).toEqual([...templateNames].sort());
    });

    it.each(SUPPORTED_LANGUAGES)('fills in every email in %s', (language) => {
        const emails = service.getAll(language);

        for (const { id, subject, html } of emails) {
            expect(subject, id).toBeTruthy();
            expect(`${subject}${html}`, id).not.toMatch(/undefined|\[object Object\]|NaN/);
        }
        expect(emails.find(({ id }) => id === 'welcome').html).toContain(`lang="${language}"`);
    });

    it('gives every email the same title style, without emojis or arrows', () => {
        const titleStyles = new Set();

        for (const { id, subject, html } of SUPPORTED_LANGUAGES.flatMap((language) => service.getAll(language))) {
            titleStyles.add(html.match(/<h1 style="([^"]*)"/)?.[1]);
            expect(`${subject}${html}`, id).not.toMatch(/\p{Extended_Pictographic}(?<!©)|→/u);
        }

        expect(titleStyles.size).toBe(1);
    });
});
