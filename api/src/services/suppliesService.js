import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';
import { ForbiddenError } from '../errors/ForbiddenError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { logger } from '../utils/logger.js';
import { hasFullAccess } from '../utils/entitlements.js';
import { FREE_TIER_LIMITS } from '../utils/freeTierLimits.js';
import { STOCK_TAKE_RESULT, SUPPLY_WHOLE_UNITS } from '../utils/supplyConstants.js';
import { assertStillExists, findClientCreatedEntity, getOwnedEntity } from '../utils/ownedEntity.js';

// Wraps a freshly-typed note with the quantity it came with (e.g. "2x for the pie"),
// so once several contributions of the same item get merged together, each one's
// context survives instead of the later merge silently overwriting the earlier note.
const formatNoteSegment = (amount, notes) => (notes ? `${amount}x ${notes}` : null);

// Appends one already-formatted notes block onto another. Used when merging two
// items that may each already carry a multi-segment note from earlier merges,
// so blocks are concatenated as-is rather than re-wrapped with another amount prefix.
const appendNotes = (existingNotes, incomingNotes) => {
    if (!incomingNotes) return existingNotes;
    return existingNotes ? `${existingNotes}, ${incomingNotes}` : incomingNotes;
};

// Freemium: shopping list and inventory are each free to browse and to add
// items to, up to this many, then require Premium for unlimited items. Each
// list has its own independent cap (they're modeled as two separate stores);
// merging an amount into an item the user already owns doesn't add a row, so
// it never counts against the cap, only creating a net-new item does.
const FREE_SHOPPING_ITEM_LIMIT = FREE_TIER_LIMITS.shoppingListItems;
const FREE_INVENTORY_ITEM_LIMIT = FREE_TIER_LIMITS.inventoryItems;

const SHOPPING_ITEM_NOT_FOUND_MESSAGE = "Shopping list item not found";
const INVENTORY_ITEM_NOT_FOUND_MESSAGE = "Inventory item not found";

export class SuppliesService {
    constructor(inventoryRepository, shoppingListRepository, userRepository) {
        this.inventoryRepository = inventoryRepository;
        this.shoppingListRepository = shoppingListRepository;
        this.userRepository = userRepository;
    }

    // ─── Shopping list ──────────────────────────────────────────────────
    async getShoppingList(userId) {
        const items = await this.shoppingListRepository.findByUserId(userId);
        return items.map(item => item.toDTO());
    }

    // Adding an item that's already on the list (same name + unit) sums into it
    // instead of creating a duplicate row, mirroring how a purchase merges into inventory.
    async addShoppingListItem(data, userId) {
        const alreadyCreated = await findClientCreatedEntity(this.shoppingListRepository, data.id, userId);
        if (alreadyCreated) return alreadyCreated.toDTO();

        const existing = await this.shoppingListRepository.findByNameAndUnit(userId, data.name, data.unit);
        if (!existing) await this._assertCanAddShoppingListItem(userId);
        const incomingNotes = formatNoteSegment(data.amount, data.notes);

        const item = existing
            ? await this.shoppingListRepository.update(existing.id, {
                name: existing.name,
                category: existing.category,
                amount: existing.amount + data.amount,
                unit: existing.unit,
                notes: appendNotes(existing.notes, incomingNotes),
            })
            : await this.shoppingListRepository.create({ ...data, userId, notes: incomingNotes });
        return item.toDTO();
    }

    async updateShoppingListItem(id, data, userId) {
        const item = await this._getOwnedShoppingListItem(id, userId);
        await this._assertNoDuplicate(this.shoppingListRepository, item, data, userId);
        const updated = assertStillExists(await this.shoppingListRepository.update(item.id, data), SHOPPING_ITEM_NOT_FOUND_MESSAGE);
        return updated.toDTO();
    }

    async deleteShoppingListItem(id, userId) {
        await this._getOwnedShoppingListItem(id, userId);
        await this.shoppingListRepository.delete(id);
    }

    // Buying an item merges it into inventory: adds to the matching item's amount
    // (same name + unit) if one already exists, otherwise creates a new one.
    // purchasedAmount lets the store not have as much as was planned (e.g. only 3 of
    // the 6 apples on the list): the bought portion moves to inventory, the rest
    // stays on the shopping list instead of disappearing.
    async markPurchased(id, userId, purchasedAmount) {
        const item = await this._getOwnedShoppingListItem(id, userId);
        if (purchasedAmount != null) this._assertAmountFitsUnit(item.unit, purchasedAmount);
        const boughtAmount = purchasedAmount != null ? Math.min(purchasedAmount, item.amount) : item.amount;

        const taken = await this.shoppingListRepository.takeAmount(id, boughtAmount);
        if (!taken) throw new NotFoundError(SHOPPING_ITEM_NOT_FOUND_MESSAGE);

        try {
            const inventoryItem = await this._addToInventory(userId, item, boughtAmount);
            return inventoryItem.toDTO();
        } catch (error) {
            await this._putBack(this.shoppingListRepository, item, boughtAmount);
            throw error;
        }
    }

    // ─── Inventory ──────────────────────────────────────────────────────
    async getInventory(userId) {
        const items = await this.inventoryRepository.findByUserId(userId);
        return items.map(item => item.toDTO());
    }

    // For cataloguing stock you already have without pretending you're about to
    // shop for it (e.g. setting up the app for the first time, or a gift). Merges
    // into an existing item with the same name + unit, same as everywhere else.
    async addInventoryItem(data, userId) {
        const alreadyCreated = await findClientCreatedEntity(this.inventoryRepository, data.id, userId);
        if (alreadyCreated) return alreadyCreated.toDTO();

        const existing = await this.inventoryRepository.findByNameAndUnit(userId, data.name, data.unit);
        if (!existing) await this._assertCanAddInventoryItem(userId);
        const incomingNotes = formatNoteSegment(data.amount, data.notes);

        const item = existing
            ? await this.inventoryRepository.update(existing.id, {
                name: existing.name,
                category: existing.category,
                amount: existing.amount + data.amount,
                unit: existing.unit,
                notes: appendNotes(existing.notes, incomingNotes),
            })
            : await this.inventoryRepository.create({ ...data, userId, notes: incomingNotes });
        return item.toDTO();
    }

    async updateInventoryItem(id, data, userId) {
        const item = await this._getOwnedInventoryItem(id, userId);
        await this._assertNoDuplicate(this.inventoryRepository, item, data, userId);
        const updated = assertStillExists(await this.inventoryRepository.update(item.id, data), INVENTORY_ITEM_NOT_FOUND_MESSAGE);
        return updated.toDTO();
    }

    async deleteInventoryItem(id, userId) {
        await this._getOwnedInventoryItem(id, userId);
        await this.inventoryRepository.delete(id);
    }

    // Using some of an item either just lowers the amount you still have (consumedAmount
    // less than what's in stock), or, once it hits zero, moves it back to the shopping
    // list - merging into an existing list entry for the same name + unit if there is one.
    async markUsedUp(id, userId, consumedAmount) {
        const item = await this._getOwnedInventoryItem(id, userId);
        if (consumedAmount != null) this._assertAmountFitsUnit(item.unit, consumedAmount);
        const usedAmount = consumedAmount != null ? Math.min(consumedAmount, item.amount) : item.amount;
        const taken = await this.inventoryRepository.takeAmount(id, usedAmount);
        if (!taken) throw new NotFoundError(INVENTORY_ITEM_NOT_FOUND_MESSAGE);

        if (taken === STOCK_TAKE_RESULT.REDUCED) {
            const stillInStock = assertStillExists(await this.inventoryRepository.findById(id), INVENTORY_ITEM_NOT_FOUND_MESSAGE);
            return stillInStock.toDTO();
        }

        try {
            const shoppingListItem = await this._addToShoppingList(userId, item, usedAmount);
            return shoppingListItem.toDTO();
        } catch (error) {
            await this._putBack(this.inventoryRepository, item, usedAmount);
            throw error;
        }
    }

    async _addToInventory(userId, item, amount) {
        const existing = await this.inventoryRepository.findByNameAndUnit(userId, item.name, item.unit);
        if (!existing) return this._createPurchasedInventoryItem(userId, item, amount);
        return this.inventoryRepository.update(existing.id, {
            name: existing.name,
            category: existing.category,
            amount: existing.amount + amount,
            unit: existing.unit,
            notes: appendNotes(existing.notes, item.notes),
        });
    }

    async _addToShoppingList(userId, item, amount) {
        const existing = await this.shoppingListRepository.findByNameAndUnit(userId, item.name, item.unit);
        if (!existing) return this._createUsedUpShoppingListItem(userId, item, amount);
        return this.shoppingListRepository.update(existing.id, {
            name: existing.name,
            category: existing.category,
            amount: existing.amount + amount,
            unit: existing.unit,
            notes: appendNotes(existing.notes, item.notes),
        });
    }

    // The amount was already taken out of its list; if it cannot be added to the other one it
    // goes back, so a failure never makes stock disappear.
    async _putBack(repository, item, amount) {
        try {
            await repository.putBack(item, amount);
        } catch (error) {
            logger.error(`[supplies] could not put back ${amount} of item ${item.id}:`, error.message);
        }
    }

    // Buying or using something up moves it between the lists, but each list still has its own
    // free-plan cap: moving a new item into one counts as adding it there.
    async _createPurchasedInventoryItem(userId, item, amount) {
        await this._assertCanAddInventoryItem(userId);
        return this.inventoryRepository.create({
            userId, name: item.name, category: item.category, amount, unit: item.unit, notes: item.notes,
        });
    }

    async _createUsedUpShoppingListItem(userId, item, amount) {
        await this._assertCanAddShoppingListItem(userId);
        return this.shoppingListRepository.create({
            userId, name: item.name, category: item.category, amount, unit: item.unit, notes: item.notes,
        });
    }

    _assertAmountFitsUnit(unit, amount) {
        if (SUPPLY_WHOLE_UNITS.includes(unit) && !Number.isInteger(amount)) {
            throw new ValidationError("validation.unitNoDecimals", "amount");
        }
    }

    // Renaming an item, or changing its unit, onto another one of the same name and unit would
    // break the rule that each name and unit is one row, which the merges rely on.
    async _assertNoDuplicate(repository, item, data, userId) {
        if (data.name === item.name && data.unit === item.unit) return;
        const other = await repository.findByNameAndUnit(userId, data.name, data.unit);
        if (other && other.id !== item.id) {
            throw new ConflictError("An item with this name and unit already exists", "name");
        }
    }

    // ─── Ownership guards ───────────────────────────────────────────────
    async _getOwnedShoppingListItem(id, userId) {
        return getOwnedEntity(this.shoppingListRepository, id, userId, SHOPPING_ITEM_NOT_FOUND_MESSAGE);
    }

    async _getOwnedInventoryItem(id, userId) {
        return getOwnedEntity(this.inventoryRepository, id, userId, INVENTORY_ITEM_NOT_FOUND_MESSAGE);
    }

    // ─── Freemium ───────────────────────────────────────────────────────
    async getFreeTierUsage(userId) {
        const [shoppingList, inventory] = await Promise.all([
            this.getShoppingListFreeTierUsage(userId),
            this.getInventoryFreeTierUsage(userId),
        ]);
        return { shoppingList, inventory };
    }

    async getShoppingListFreeTierUsage(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (hasFullAccess(user)) {
            return { limited: false, used: null, limit: FREE_SHOPPING_ITEM_LIMIT };
        }

        const used = await this.shoppingListRepository.countByUserId(userId);
        return { limited: true, used, limit: FREE_SHOPPING_ITEM_LIMIT };
    }

    async getInventoryFreeTierUsage(userId) {
        const user = await this.userRepository.getUserById(userId);
        if (hasFullAccess(user)) {
            return { limited: false, used: null, limit: FREE_INVENTORY_ITEM_LIMIT };
        }

        const used = await this.inventoryRepository.countByUserId(userId);
        return { limited: true, used, limit: FREE_INVENTORY_ITEM_LIMIT };
    }

    async _assertCanAddShoppingListItem(userId) {
        const usage = await this.getShoppingListFreeTierUsage(userId);
        if (usage.limited && usage.used >= usage.limit) {
            throw new ForbiddenError(`Free plan limit of ${FREE_SHOPPING_ITEM_LIMIT} shopping list items reached`, 'shoppingListCap');
        }
    }

    async _assertCanAddInventoryItem(userId) {
        const usage = await this.getInventoryFreeTierUsage(userId);
        if (usage.limited && usage.used >= usage.limit) {
            throw new ForbiddenError(`Free plan limit of ${FREE_INVENTORY_ITEM_LIMIT} inventory items reached`, 'inventoryCap');
        }
    }
}
