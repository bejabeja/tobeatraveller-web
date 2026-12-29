import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TERMS_VERSION } from '../../utils/termsVersion.js';

describe('TERMS_VERSION', () => {
    // api/ cannot import shared/: this is what keeps the two dates together.
    it('is the day the legal pages say they last changed', () => {
        const legalConstants = readFileSync(new URL('../../../../shared/src/utils/constants/legal.js', import.meta.url), 'utf8');

        expect(legalConstants).toContain(`LEGAL_LAST_UPDATED_DAY = '${TERMS_VERSION}'`);
    });
});
