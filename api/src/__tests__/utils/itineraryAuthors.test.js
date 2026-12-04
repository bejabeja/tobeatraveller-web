import { describe, expect, it, vi } from 'vitest';
import { attachAuthors } from '../../utils/itineraryAuthors.js';

describe('attachAuthors()', () => {
    it('does not query at all when there are no trips', async () => {
        const userRepository = { getUsersByIds: vi.fn() };

        await attachAuthors(userRepository, []);

        expect(userRepository.getUsersByIds).not.toHaveBeenCalled();
    });

    it('leaves a trip without author when its author no longer exists', async () => {
        const userRepository = { getUsersByIds: vi.fn().mockResolvedValue([]) };
        const trip = { userId: 'gone', addUser: vi.fn() };

        await attachAuthors(userRepository, [trip]);

        expect(trip.addUser).not.toHaveBeenCalled();
    });
});
