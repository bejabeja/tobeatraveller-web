import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import config from '../../config/config.js';
import { SuppliesService } from '../../services/suppliesService.js';
import { STOCK_TAKE_RESULT } from '../../utils/supplyConstants.js';

const makeShoppingListItem = (overrides = {}) => ({
    id: 'sl-1', userId: 'user-1', name: 'Pasta', category: 'food', amount: 500, unit: 'g', notes: null,
    toDTO() { return { id: this.id, name: this.name, amount: this.amount, unit: this.unit }; },
    ...overrides,
});

const makeInventoryItem = (overrides = {}) => ({
    id: 'inv-1', userId: 'user-1', name: 'Pasta', category: 'food', amount: 100, unit: 'g', notes: null,
    toDTO() { return { id: this.id, name: this.name, amount: this.amount, unit: this.unit }; },
    ...overrides,
});

describe('SuppliesService', () => {
    let inventoryRepository;
    let shoppingListRepository;
    let userRepository;
    let service;

    beforeEach(() => {
        inventoryRepository = {
            findByNameAndUnit: async () => null,
            create: async (data) => makeInventoryItem({ ...data, id: 'inv-new' }),
            update: async (id, data) => makeInventoryItem({ id, ...data }),
            findById: async () => makeInventoryItem(),
            delete: async () => {},
            takeAmount: async () => STOCK_TAKE_RESULT.EMPTIED,
            putBack: async () => {},
            countByUserId: async () => 0,
        };
        shoppingListRepository = {
            findById: async () => makeShoppingListItem(),
            findByNameAndUnit: async () => null,
            delete: async () => {},
            takeAmount: async () => STOCK_TAKE_RESULT.EMPTIED,
            putBack: async () => {},
            create: async (data) => makeShoppingListItem({ ...data, id: 'sl-new' }),
            update: async (id, data) => makeShoppingListItem({ id, ...data }),
            countByUserId: async () => 0,
        };
        userRepository = {
            getUserById: async () => ({ role: 'user', isPremium: () => false }),
        };
        service = new SuppliesService(inventoryRepository, shoppingListRepository, userRepository);
    });

    describe('addShoppingListItem()', () => {
        // Adding merges into a same-name item, so a replayed add that isn't
        // recognized would double the amount instead of just duplicating a row.
        it('returns the item already created with that client id instead of merging the amount again', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ id: 'client-id-1', amount: 3 });
            let updated = false;
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ id: 'client-id-1', amount: 3 });
            shoppingListRepository.update = async () => { updated = true; };

            const result = await service.addShoppingListItem({ id: 'client-id-1', name: 'Pasta', category: 'food', amount: 3, unit: 'g' }, 'user-1');

            expect(result.amount).toBe(3);
            expect(updated).toBe(false);
        });

        it('creates the item with the client id when nothing has that id yet', async () => {
            shoppingListRepository.findById = async () => null;
            let createArgs;
            shoppingListRepository.create = async (data) => { createArgs = data; return makeShoppingListItem({ ...data }); };

            await service.addShoppingListItem({ id: 'client-id-1', name: 'Pasta', category: 'food', amount: 3, unit: 'g' }, 'user-1');

            expect(createArgs.id).toBe('client-id-1');
        });

        it('sums the amount into an existing shopping list item with the same name and unit', async () => {
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ amount: 2 });
            let updateArgs;
            shoppingListRepository.update = async (id, data) => { updateArgs = { id, data }; return makeShoppingListItem({ id, ...data }); };

            const result = await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 3, unit: 'units' }, 'user-1');

            expect(updateArgs.data.amount).toBe(5); // 2 existing + 3 added
            expect(result.amount).toBe(5);
        });

        it('creates a new shopping list item when none matches by name and unit', async () => {
            shoppingListRepository.findByNameAndUnit = async () => null;
            let createArgs;
            shoppingListRepository.create = async (data) => { createArgs = data; return makeShoppingListItem({ ...data, id: 'sl-new' }); };

            const result = await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 3, unit: 'units' }, 'user-1');

            expect(createArgs.amount).toBe(3);
            expect(result.id).toBe('sl-new');
        });

        it('wraps a fresh note with its quantity instead of storing it bare', async () => {
            shoppingListRepository.findByNameAndUnit = async () => null;
            let createArgs;
            shoppingListRepository.create = async (data) => { createArgs = data; return makeShoppingListItem({ ...data, id: 'sl-new' }); };

            await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 2, unit: 'units', notes: 'para tarta' }, 'user-1');

            expect(createArgs.notes).toBe('2x para tarta');
        });

        it('appends the new note to the existing one instead of overwriting it', async () => {
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ amount: 2, notes: '2x para tarta' });
            let updateArgs;
            shoppingListRepository.update = async (id, data) => { updateArgs = { id, data }; return makeShoppingListItem({ id, ...data }); };

            await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 2, unit: 'units', notes: 'desayuno' }, 'user-1');

            expect(updateArgs.data.notes).toBe('2x para tarta, 2x desayuno');
        });

        it('leaves the existing note untouched when the new contribution has no note', async () => {
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ amount: 2, notes: '2x para tarta' });
            let updateArgs;
            shoppingListRepository.update = async (id, data) => { updateArgs = { id, data }; return makeShoppingListItem({ id, ...data }); };

            await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 1, unit: 'units' }, 'user-1');

            expect(updateArgs.data.notes).toBe('2x para tarta');
            expect(updateArgs.data.amount).toBe(3);
        });

        it('throws a ForbiddenError tagged "shoppingListCap" once a free user already has 10 items', async () => {
            shoppingListRepository.countByUserId = async () => 10;

            await expect(
                service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 1, unit: 'units' }, 'user-1')
            ).rejects.toMatchObject({ statusCode: 403, field: 'shoppingListCap' });
        });

        it('does not block merging into an item the user already owns, even at the cap', async () => {
            shoppingListRepository.countByUserId = async () => 10;
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ amount: 2 });

            const result = await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 1, unit: 'units' }, 'user-1');

            expect(result.amount).toBe(3);
        });

        it('lets a premium user past the shopping list free-tier cap', async () => {
            userRepository.getUserById = async () => ({ role: 'user', isPremium: () => true });
            shoppingListRepository.countByUserId = async () => 50;

            const result = await service.addShoppingListItem({ name: 'Manzanas', category: 'food', amount: 1, unit: 'units' }, 'user-1');

            expect(result.id).toBe('sl-new');
        });
    });

    describe('addInventoryItem()', () => {
        it('returns the item already created with that client id instead of merging the amount again', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ id: 'client-id-1', amount: 2 });
            let updated = false;
            inventoryRepository.update = async () => { updated = true; };

            const result = await service.addInventoryItem({ id: 'client-id-1', name: 'Pasta', category: 'food', amount: 2, unit: 'g' }, 'user-1');

            expect(result.id).toBe('client-id-1');
            expect(updated).toBe(false);
        });

        it('sums the amount into an existing inventory item with the same name and unit', async () => {
            inventoryRepository.findByNameAndUnit = async () => makeInventoryItem({ amount: 100 });
            let updateArgs;
            inventoryRepository.update = async (id, data) => { updateArgs = { id, data }; return makeInventoryItem({ id, ...data }); };

            const result = await service.addInventoryItem({ name: 'Pasta', category: 'food', amount: 200, unit: 'g' }, 'user-1');

            expect(updateArgs.data.amount).toBe(300);
            expect(result.amount).toBe(300);
        });

        it('creates a new inventory item directly when none matches, without going through the shopping list', async () => {
            inventoryRepository.findByNameAndUnit = async () => null;
            let createArgs;
            inventoryRepository.create = async (data) => { createArgs = data; return makeInventoryItem({ ...data, id: 'inv-new' }); };
            let shoppingListCreateCalled = false;
            shoppingListRepository.create = async () => { shoppingListCreateCalled = true; };

            const result = await service.addInventoryItem({ name: 'Latas de atún', category: 'food', amount: 6, unit: 'cans' }, 'user-1');

            expect(createArgs.amount).toBe(6);
            expect(shoppingListCreateCalled).toBe(false);
            expect(result.id).toBe('inv-new');
        });

        it('throws a ForbiddenError tagged "inventoryCap" once a free user already has 10 items', async () => {
            inventoryRepository.countByUserId = async () => 10;

            await expect(
                service.addInventoryItem({ name: 'Latas de atún', category: 'food', amount: 1, unit: 'cans' }, 'user-1')
            ).rejects.toMatchObject({ statusCode: 403, field: 'inventoryCap' });
        });

        it('does not block merging into an item the user already owns, even at the cap', async () => {
            inventoryRepository.countByUserId = async () => 10;
            inventoryRepository.findByNameAndUnit = async () => makeInventoryItem({ amount: 100 });

            const result = await service.addInventoryItem({ name: 'Pasta', category: 'food', amount: 50, unit: 'g' }, 'user-1');

            expect(result.amount).toBe(150);
        });
    });

    describe('getFreeTierUsage()', () => {
        it('reports how many items a free user has used on each list independently', async () => {
            shoppingListRepository.countByUserId = async () => 3;
            inventoryRepository.countByUserId = async () => 7;

            const usage = await service.getFreeTierUsage('user-1');

            expect(usage).toEqual({
                shoppingList: { limited: true, used: 3, limit: 10 },
                inventory: { limited: true, used: 7, limit: 10 },
            });
        });

        describe('while billing is off', () => {
            afterEach(() => {
                config.billingEnabled = true;
            });

            it('leaves a free user without a limit on both lists', async () => {
                config.billingEnabled = false;
                userRepository.getUserById = async () => ({ role: 'user', isPremium: () => false });

                const usage = await service.getFreeTierUsage('user-1');

                expect(usage.shoppingList.limited).toBe(false);
                expect(usage.inventory.limited).toBe(false);
            });
        });

        it('reports an unlimited free tier on both lists for premium users', async () => {
            userRepository.getUserById = async () => ({ role: 'user', isPremium: () => true });

            const usage = await service.getFreeTierUsage('user-1');

            expect(usage).toEqual({
                shoppingList: { limited: false, used: null, limit: 10 },
                inventory: { limited: false, used: null, limit: 10 },
            });
        });
    });

    describe('markPurchased()', () => {
        it('sums the amount into an existing inventory item with the same name and unit', async () => {
            inventoryRepository.findByNameAndUnit = async () => makeInventoryItem({ amount: 100 });
            let updateArgs;
            inventoryRepository.update = async (id, data) => { updateArgs = { id, data }; return makeInventoryItem({ id, ...data }); };

            const result = await service.markPurchased('sl-1', 'user-1');

            expect(updateArgs.data.amount).toBe(600); // 100 existing + 500 bought
            expect(result.amount).toBe(600);
        });

        it('creates a new inventory item when none matches by name and unit', async () => {
            inventoryRepository.findByNameAndUnit = async () => null;
            let createArgs;
            inventoryRepository.create = async (data) => { createArgs = data; return makeInventoryItem({ ...data, id: 'inv-new' }); };

            const result = await service.markPurchased('sl-1', 'user-1');

            expect(createArgs.amount).toBe(500);
            expect(createArgs.name).toBe('Pasta');
            expect(result.id).toBe('inv-new');
        });

        it('moves only the purchased amount to inventory and leaves the rest on the list when the store had less than planned', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ name: 'Manzanas', amount: 6, unit: 'units' });
            inventoryRepository.findByNameAndUnit = async () => null;
            let createArgs;
            inventoryRepository.create = async (data) => { createArgs = data; return makeInventoryItem({ ...data, id: 'inv-new' }); };
            let taken;
            shoppingListRepository.takeAmount = async (id, amount) => { taken = { id, amount }; return STOCK_TAKE_RESULT.EMPTIED; };

            await service.markPurchased('sl-1', 'user-1', 3);

            expect(createArgs.amount).toBe(3);
            expect(taken).toEqual({ id: 'sl-1', amount: 3 }); // the other 3 stay on the list
        });

        it('removes the shopping list item when the purchased amount covers everything planned', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ amount: 6, unit: 'units' });
            let taken;
            shoppingListRepository.takeAmount = async (id, amount) => { taken = { id, amount }; return STOCK_TAKE_RESULT.EMPTIED; };

            await service.markPurchased('sl-1', 'user-1', 6);

            expect(taken).toEqual({ id: 'sl-1', amount: 6 });
        });

        it('clamps purchasedAmount to what was actually on the list instead of fabricating extra stock', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ name: 'Manzanas', amount: 3, unit: 'units' });
            inventoryRepository.findByNameAndUnit = async () => null;
            let createArgs;
            inventoryRepository.create = async (data) => { createArgs = data; return makeInventoryItem({ ...data, id: 'inv-new' }); };
            let taken;
            shoppingListRepository.takeAmount = async (id, amount) => { taken = { id, amount }; return STOCK_TAKE_RESULT.EMPTIED; };

            await service.markPurchased('sl-1', 'user-1', 10);

            expect(createArgs.amount).toBe(3); // clamped to the 3 that were actually on the list
            expect(taken.amount).toBe(3);
        });

        it('takes the whole amount off the shopping list when no purchased amount is given', async () => {
            let taken;
            shoppingListRepository.takeAmount = async (id, amount) => { taken = { id, amount }; return STOCK_TAKE_RESULT.EMPTIED; };

            await service.markPurchased('sl-1', 'user-1');

            expect(taken).toEqual({ id: 'sl-1', amount: 500 });
        });

        // Regression: two purchases of the same item at once both read it and both added it to the
        // inventory, so the stock doubled. Now the one that cannot take the amount stops.
        it('adds nothing to the inventory when another request already took the amount from the list', async () => {
            shoppingListRepository.takeAmount = async () => false;
            let added = false;
            inventoryRepository.create = async () => { added = true; };
            inventoryRepository.update = async () => { added = true; };

            await expect(service.markPurchased('sl-1', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
            expect(added).toBe(false);
        });

        // Regression-in-waiting: with the amount already taken, a failure while saving must not make it vanish.
        it('puts the amount back on the shopping list when it cannot be added to the inventory', async () => {
            inventoryRepository.create = async () => { throw new Error('database down'); };
            let putBack;
            shoppingListRepository.putBack = async (item, amount) => { putBack = { id: item.id, amount }; };

            await expect(service.markPurchased('sl-1', 'user-1')).rejects.toThrow('database down');
            expect(putBack).toEqual({ id: 'sl-1', amount: 500 });
        });

        it('does not merge items with different units even if the name matches', async () => {
            inventoryRepository.findByNameAndUnit = async (userId, name, unit) => {
                // simulates the repository's exact-unit-match query: a 1kg item never matches a "g" lookup
                return unit === 'g' ? null : makeInventoryItem({ amount: 1, unit: 'kg' });
            };
            let createArgs;
            inventoryRepository.create = async (data) => { createArgs = data; return makeInventoryItem({ ...data, id: 'inv-new' }); };

            await service.markPurchased('sl-1', 'user-1');

            expect(createArgs).toBeDefined();
            expect(createArgs.unit).toBe('g');
        });

        it('appends the shopping list note block onto the existing inventory note as-is', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ amount: 500, notes: '500g para lasaña' });
            inventoryRepository.findByNameAndUnit = async () => makeInventoryItem({ amount: 100, notes: '100g sobrante' });
            let updateArgs;
            inventoryRepository.update = async (id, data) => { updateArgs = { id, data }; return makeInventoryItem({ id, ...data }); };

            await service.markPurchased('sl-1', 'user-1');

            expect(updateArgs.data.notes).toBe('100g sobrante, 500g para lasaña');
        });

        it('throws NotFoundError when the shopping list item does not exist', async () => {
            shoppingListRepository.findById = async () => null;

            await expect(service.markPurchased('missing', 'user-1')).rejects.toThrow('Shopping list item not found');
        });

        it('answers not found, as if it did not exist, when the shopping list item belongs to another user', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ userId: 'someone-else' });

            await expect(service.markPurchased('sl-1', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
        });
    });

    describe('free plan caps when items move between the lists', () => {
        const FULL = 10;

        // Regression: buying created an inventory row without the cap check, so a free user could
        // grow the inventory past its limit just by buying.
        it('does not let a free user buy a new item into a full inventory', async () => {
            inventoryRepository.countByUserId = async () => FULL;

            await expect(service.markPurchased('sl-1', 'user-1')).rejects.toMatchObject({ statusCode: 403 });
        });

        it('still lets a free user buy more of an item the inventory already has', async () => {
            inventoryRepository.countByUserId = async () => FULL;
            inventoryRepository.findByNameAndUnit = async () => makeInventoryItem();

            await expect(service.markPurchased('sl-1', 'user-1')).resolves.toBeDefined();
        });

        it('does not let a free user use up an item into a full shopping list', async () => {
            shoppingListRepository.countByUserId = async () => FULL;

            await expect(service.markUsedUp('inv-1', 'user-1')).rejects.toMatchObject({ statusCode: 403 });
        });
    });

    describe('amounts that do not fit the unit', () => {
        // Regression: the whole-number rule only applied to adding, so buying 1.5 of a unit
        // item stored a fractional count.
        it('rejects a fractional purchase of something counted in units', async () => {
            shoppingListRepository.findById = async () => makeShoppingListItem({ amount: 6, unit: 'units' });

            await expect(service.markPurchased('sl-1', 'user-1', 1.5)).rejects.toMatchObject({ statusCode: 400 });
        });

        it('rejects using up a fraction of something counted in cans', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ amount: 6, unit: 'cans' });

            await expect(service.markUsedUp('inv-1', 'user-1', 0.5)).rejects.toMatchObject({ statusCode: 400 });
        });
    });

    describe('renaming onto an item that already exists', () => {
        // Regression: a rename could collide with another row of the same name and unit, which
        // broke the one-row-per-name rule the merges rely on.
        it('refuses to rename a shopping list item onto another one', async () => {
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ id: 'sl-other', name: 'Rice' });

            await expect(service.updateShoppingListItem('sl-1', { name: 'Rice', category: 'food', amount: 1, unit: 'g' }, 'user-1'))
                .rejects.toMatchObject({ statusCode: 409 });
        });

        it('lets an item be edited without changing its name and unit', async () => {
            await expect(service.updateInventoryItem('inv-1', { name: 'Pasta', category: 'food', amount: 5, unit: 'g' }, 'user-1'))
                .resolves.toBeDefined();
        });
    });

    describe('markUsedUp()', () => {
        it('moves the inventory item back to the shopping list with the same details', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ name: 'Peppers', category: 'food', amount: 1, unit: 'units' });
            let createArgs;
            shoppingListRepository.create = async (data) => { createArgs = data; return makeShoppingListItem({ ...data, id: 'sl-new' }); };

            const result = await service.markUsedUp('inv-1', 'user-1');

            expect(createArgs).toMatchObject({ name: 'Peppers', category: 'food', amount: 1, unit: 'units' });
            expect(result.name).toBe('Peppers');
        });

        it('only lowers the amount and keeps the item in inventory when the consumed amount is less than what is in stock', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ name: 'Pasta', amount: 600, unit: 'g' });
            let taken;
            inventoryRepository.takeAmount = async (id, amount) => {
                taken = { id, amount };
                inventoryRepository.findById = async () => makeInventoryItem({ amount: 400 });
                return STOCK_TAKE_RESULT.REDUCED;
            };
            let createCalled = false;
            shoppingListRepository.create = async () => { createCalled = true; };

            const result = await service.markUsedUp('inv-1', 'user-1', 200);

            expect(taken).toEqual({ id: 'inv-1', amount: 200 });
            expect(createCalled).toBe(false);
            expect(result.amount).toBe(400);
        });

        it('clamps the consumed amount to what is actually in stock', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ name: 'Pasta', amount: 100, unit: 'g' });
            let createArgs;
            shoppingListRepository.create = async (data) => { createArgs = data; return makeShoppingListItem({ ...data, id: 'sl-new' }); };

            await service.markUsedUp('inv-1', 'user-1', 500); // more than the 100g actually in stock

            expect(createArgs.amount).toBe(100);
        });

        it('merges into an existing shopping list entry for the same name and unit instead of duplicating it', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ name: 'Manzanas', category: 'food', amount: 2, unit: 'units', notes: '2x last batch' });
            shoppingListRepository.findByNameAndUnit = async () => makeShoppingListItem({ name: 'Manzanas', amount: 3, unit: 'units', notes: '3x for pie' });
            let updateArgs;
            shoppingListRepository.update = async (id, data) => { updateArgs = { id, data }; return makeShoppingListItem({ id, ...data }); };

            await service.markUsedUp('inv-1', 'user-1');

            expect(updateArgs.data.amount).toBe(5); // 3 existing on the list + 2 just used up
            expect(updateArgs.data.notes).toBe('3x for pie, 2x last batch');
        });

        it('takes the whole stock out of the inventory when it is used up', async () => {
            let taken;
            inventoryRepository.takeAmount = async (id, amount) => { taken = { id, amount }; return STOCK_TAKE_RESULT.EMPTIED; };

            await service.markUsedUp('inv-1', 'user-1');

            expect(taken).toEqual({ id: 'inv-1', amount: 100 });
        });

        // Regression: the stock was judged from a stale read, so a request that really used up what
        // was left treated it as a partial use, found nothing and answered 404 with the stock gone.
        it('moves what was used up to the shopping list even if the stock read was stale and only part of it was asked', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ amount: 5 });
            inventoryRepository.takeAmount = async () => STOCK_TAKE_RESULT.EMPTIED;
            let createArgs;
            shoppingListRepository.create = async (data) => { createArgs = data; return makeShoppingListItem({ ...data, id: 'sl-new' }); };

            await service.markUsedUp('inv-1', 'user-1', 3);

            expect(createArgs.amount).toBe(3);
        });

        // Regression: two uses of the same item at once both moved it to the shopping list.
        it('adds nothing to the shopping list when another request already took the stock', async () => {
            inventoryRepository.takeAmount = async () => false;
            let added = false;
            shoppingListRepository.create = async () => { added = true; };

            await expect(service.markUsedUp('inv-1', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
            expect(added).toBe(false);
        });

        it('puts the stock back in the inventory when it cannot be added to the shopping list', async () => {
            shoppingListRepository.create = async () => { throw new Error('database down'); };
            let putBack;
            inventoryRepository.putBack = async (item, amount) => { putBack = { id: item.id, amount }; };

            await expect(service.markUsedUp('inv-1', 'user-1')).rejects.toThrow('database down');
            expect(putBack).toEqual({ id: 'inv-1', amount: 100 });
        });

        it('throws NotFoundError when the inventory item does not exist', async () => {
            inventoryRepository.findById = async () => null;

            await expect(service.markUsedUp('missing', 'user-1')).rejects.toThrow('Inventory item not found');
        });

        it('answers not found, as if it did not exist, when the inventory item belongs to another user', async () => {
            inventoryRepository.findById = async () => makeInventoryItem({ userId: 'someone-else' });

            await expect(service.markUsedUp('inv-1', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
        });
    });
});
