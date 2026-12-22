import { describe, expect, it } from 'vitest';
import { coverPhotoCredit } from '../../utils/coverPhoto.js';

const credit = { author: 'Hervé Simon', license: 'CC BY-SA 2.0', licenseUrl: null, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tuscany.jpg' };

describe('coverPhotoCredit', () => {
    it('names who took the photo and its licence, with the photo page to link to', () => {
        expect(coverPhotoCredit(credit)).toEqual({ who: 'Hervé Simon, CC BY-SA 2.0', sourceUrl: credit.sourceUrl });
    });

    it('gives the licence alone when the photo does not say who took it', () => {
        expect(coverPhotoCredit({ ...credit, author: null }).who).toBe('CC BY-SA 2.0');
    });

    it('has nothing to credit for a cover the owner uploaded', () => {
        expect(coverPhotoCredit(null)).toBeNull();
    });

    it('links nowhere but Commons', () => {
        expect(coverPhotoCredit({ ...credit, sourceUrl: 'javascript:alert(1)' })).toBeNull();
    });
});
