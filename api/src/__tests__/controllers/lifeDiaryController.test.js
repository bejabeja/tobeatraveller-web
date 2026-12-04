import { describe, expect, it, vi } from 'vitest';
import { LifeDiaryController } from '../../controllers/lifeDiaryController.js';
import { ValidationError } from '../../errors/ValidationError.js';

describe('LifeDiaryController entry field', () => {
    const service = { createEntry: vi.fn(), updateEntry: vi.fn() };
    const controller = new LifeDiaryController(service);

    // Regression: a missing or broken `entry` field threw a SyntaxError outside any try, and the
    // error handler answered 500.
    it.each([
        ['missing', undefined],
        ['not JSON', '{oops'],
    ])('answers a bad request on create when the entry field is %s', async (_case, entry) => {
        const next = vi.fn();

        await controller.createEntry({ body: { entry }, user: { id: 'user-1' } }, {}, next);

        expect(next.mock.calls[0][0]).toBeInstanceOf(ValidationError);
        expect(service.createEntry).not.toHaveBeenCalled();
    });

    it('answers a bad request on update when the entry field is not JSON', async () => {
        const next = vi.fn();

        await controller.updateEntry({ body: { entry: '{oops' }, params: { id: 'e1' }, user: { id: 'user-1' } }, {}, next);

        expect(next.mock.calls[0][0]).toBeInstanceOf(ValidationError);
        expect(service.updateEntry).not.toHaveBeenCalled();
    });
});
