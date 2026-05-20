ALTER TABLE expense_items
    ADD COLUMN item_name_translated VARCHAR(200) NULL;

ALTER TABLE expenses
    ADD COLUMN location_name_translated VARCHAR(255) NULL;
