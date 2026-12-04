import { describe, expect, it } from 'vitest';
import { createLatestRequestTracker } from '../../utils/latestRequest.js';

describe('createLatestRequestTracker', () => {
    it('knows the request just started is the latest', () => {
        const tracker = createLatestRequestTracker();

        expect(tracker.isLatest(tracker.start())).toBe(true);
    });

    // Regression: an older, slower response arriving last overwrote the list for the newer filters.
    it('knows an earlier request is no longer the latest once another started', () => {
        const tracker = createLatestRequestTracker();
        const first = tracker.start();
        const second = tracker.start();

        expect(tracker.isLatest(first)).toBe(false);
        expect(tracker.isLatest(second)).toBe(true);
    });
});
