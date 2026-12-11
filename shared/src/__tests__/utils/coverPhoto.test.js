import { describe, expect, it } from 'vitest';
import { ownCoverPhotoUrl } from '../../utils/coverPhoto.js';

const PLACEHOLDER = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';

describe('ownCoverPhotoUrl', () => {
    it('gives the cover photo the trip has of its own', () => {
        expect(ownCoverPhotoUrl({ photoUrl: 'https://res.cloudinary.com/x/cover.jpg', hasPhoto: true })).toBe('https://res.cloudinary.com/x/cover.jpg');
    });

    // Regression: the placeholder's logo showed behind the trip's title, and in the edit page
    // as a cover that could be changed or removed.
    it('gives nothing for a trip shown with the placeholder', () => {
        expect(ownCoverPhotoUrl({ photoUrl: PLACEHOLDER, hasPhoto: false })).toBeNull();
    });

    it('gives nothing while the trip has not loaded', () => {
        expect(ownCoverPhotoUrl(null)).toBeNull();
    });
});
