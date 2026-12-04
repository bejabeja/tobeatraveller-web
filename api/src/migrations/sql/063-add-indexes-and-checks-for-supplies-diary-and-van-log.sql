-- Supplies, packing items and diary photos were read by user or entry with no index, so every
-- list, count and cascade scanned the whole table. Plain CREATE INDEX (not CONCURRENTLY):
-- migrate.js runs each file in one transaction, which CONCURRENTLY cannot be part of.
CREATE INDEX IF NOT EXISTS idx_inventory_items_user_id ON inventory_items(user_id);
CREATE INDEX IF NOT EXISTS idx_shopping_list_items_user_id ON shopping_list_items(user_id);
CREATE INDEX IF NOT EXISTS idx_packing_list_items_user_id ON packing_list_items(user_id);
CREATE INDEX IF NOT EXISTS idx_life_diary_images_entry_id ON life_diary_images(entry_id);
CREATE INDEX IF NOT EXISTS idx_van_log_entries_user_id_entry_date ON van_log_entries(user_id, entry_date DESC);

-- What the API already refuses, now also refused by the database. NOT VALID: rows that are
-- already there are not checked, only what is written from now on.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_items_amount_positive') THEN
        ALTER TABLE inventory_items ADD CONSTRAINT inventory_items_amount_positive CHECK (amount > 0) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shopping_list_items_amount_positive') THEN
        ALTER TABLE shopping_list_items ADD CONSTRAINT shopping_list_items_amount_positive CHECK (amount > 0) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'van_log_entries_amount_not_negative') THEN
        ALTER TABLE van_log_entries ADD CONSTRAINT van_log_entries_amount_not_negative CHECK (amount >= 0) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'van_log_entries_currency_letters') THEN
        ALTER TABLE van_log_entries ADD CONSTRAINT van_log_entries_currency_letters CHECK (currency ~ '^[A-Za-z]{3}$') NOT VALID;
    END IF;
END $$;
