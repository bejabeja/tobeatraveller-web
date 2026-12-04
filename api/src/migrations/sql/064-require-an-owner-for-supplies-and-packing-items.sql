-- Like 062, for the rest of what a person keeps: the API always creates these for the person
-- signed in, and deleting the account deletes them. Fails while a row without an owner exists.
ALTER TABLE inventory_items ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE shopping_list_items ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE packing_list_items ALTER COLUMN user_id SET NOT NULL;
