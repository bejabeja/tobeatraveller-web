import { describe, expect, it } from 'vitest';
import bcrypt from 'bcrypt';
import { assertCurrentPassword } from '../../utils/currentPassword.js';
import { ValidationError } from '../../errors/ValidationError.js';

describe('assertCurrentPassword', () => {
    it('lets through the right password', async () => {
        const user = { password: await bcrypt.hash('right-password', 4) };

        await expect(assertCurrentPassword(user, 'right-password')).resolves.toBeUndefined();
    });

    it('refuses a wrong one on its field', async () => {
        const user = { password: await bcrypt.hash('right-password', 4) };

        await expect(assertCurrentPassword(user, 'wrong')).rejects.toMatchObject({
            message: 'Current password is incorrect', field: 'currentPassword',
        });
    });

    // Regression guard: comparing against no password threw, a server error instead of an answer.
    it('tells an account that signs in with Google that it has no password yet', async () => {
        const error = await assertCurrentPassword({ password: null }, 'anything').catch((caught) => caught);

        expect(error).toBeInstanceOf(ValidationError);
        expect(error).toMatchObject({ message: 'No password set', field: 'currentPassword' });
    });
});
