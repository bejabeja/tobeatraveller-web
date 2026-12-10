import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        setupFiles: ['./src/__tests__/setup/inMemoryRateLimits.js'],
        // The suites exercise the paid plans; the launch mode without them has its own tests.
        env: { BILLING_ENABLED: 'true' },
    },
});
