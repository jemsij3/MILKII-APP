ALTER TABLE items ADD COLUMN text_lang TEXT DEFAULT 'en';
ALTER TABLE items ADD COLUMN allow_resell INTEGER DEFAULT 0;
ALTER TABLE items ADD COLUMN wholesale_price REAL DEFAULT NULL;
ALTER TABLE items ADD COLUMN parent_product_id TEXT DEFAULT NULL;
ALTER TABLE items ADD COLUMN supplier_user_id TEXT DEFAULT NULL;
ALTER TABLE items ADD COLUMN supplier_username TEXT DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_items_parent_product ON items(parent_product_id);
