import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));

import client from '../../db/clientPostgres.js';
import { InventoryRepository } from '../../repositories/inventoryRepository.js';
import { STOCK_TAKE_RESULT } from '../../utils/supplyConstants.js';
import { ShoppingListRepository } from '../../repositories/shoppingListRepository.js';

describe.each([
    ['inventory', new InventoryRepository(), 'inventory_items'],
    ['shopping list', new ShoppingListRepository(), 'shopping_list_items'],
])('taking an amount out of the %s', (_name, repository, table) => {
    beforeEach(() => client.query.mockReset());

    it('deletes the row when the amount is exactly all that is left, and stops there', async () => {
        client.query.mockResolvedValueOnce({ rowCount: 1 });

        expect(await repository.takeAmount('item-1', 5)).toBe(STOCK_TAKE_RESULT.EMPTIED);
        expect(client.query).toHaveBeenCalledTimes(1);
        expect(client.query.mock.calls[0][0]).toMatch(new RegExp(`DELETE FROM ${table} WHERE id = \\$1 AND amount = \\$2`));
    });

    it('lowers the amount when less than all is taken', async () => {
        client.query.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rowCount: 1 });

        expect(await repository.takeAmount('item-1', 2)).toBe(STOCK_TAKE_RESULT.REDUCED);
        expect(client.query.mock.calls[1][0]).toMatch(/SET amount = amount - \$2/);
        expect(client.query.mock.calls[1][0]).toMatch(/amount > \$2/);
    });

    // Regression: deleting whenever the amount was "at most" what was asked removed rows holding
    // less than that (another request had already taken part), and the stock vanished.
    it('never deletes a row that holds less than what was asked', async () => {
        client.query.mockResolvedValue({ rowCount: 0 });

        await repository.takeAmount('item-1', 6);

        client.query.mock.calls.filter(([sql]) => /DELETE/.test(sql))
            .forEach(([sql]) => expect(sql).not.toMatch(/amount <=/));
    });

    it('tries once more when another request changed the row between the two statements', async () => {
        client.query
            .mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rowCount: 0 })
            .mockResolvedValueOnce({ rowCount: 1 });

        expect(await repository.takeAmount('item-1', 6)).toBe(STOCK_TAKE_RESULT.EMPTIED);
    });

    // Regression: two requests at once both read the same stock and both used it.
    it('answers null when that much is no longer there', async () => {
        client.query.mockResolvedValue({ rowCount: 0 });

        expect(await repository.takeAmount('item-1', 2)).toBeNull();
    });

    it('puts an amount back into the row, or recreates the row if it was deleted', async () => {
        client.query.mockResolvedValue({ rowCount: 1 });

        await repository.putBack({ id: 'item-1', userId: 'u1', name: 'Pasta', category: 'food', unit: 'g', notes: null }, 500);

        const [sql, params] = client.query.mock.calls[0];
        expect(sql).toMatch(/ON CONFLICT \(id\) DO UPDATE SET amount = .*amount \+ EXCLUDED\.amount/);
        expect(params).toEqual(['item-1', 'u1', 'Pasta', 'food', 500, 'g', null]);
    });
});
