-- The API refuses a second item with the same name in a category of a list, but only by
-- reading first, so two requests at once both got in. This makes the database refuse it too.
-- Skipped, with a notice, while duplicates already exist: they have to be sorted out first,
-- and deleting someone's items here would be worse than waiting.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM packing_list_items GROUP BY list_id, category, lower(name) HAVING COUNT(*) > 1
    ) THEN
        RAISE NOTICE 'packing_list_items has duplicates: unique index not created';
    ELSE
        CREATE UNIQUE INDEX IF NOT EXISTS idx_packing_list_items_unique_name
            ON packing_list_items (list_id, category, lower(name));
    END IF;
END $$;
