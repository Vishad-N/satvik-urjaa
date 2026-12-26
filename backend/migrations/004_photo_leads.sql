-- "Get Now" on a product page: a WhatsApp number asking for photos of that product.
ALTER TABLE leads DROP CONSTRAINT leads_type_check;
ALTER TABLE leads ADD CONSTRAINT leads_type_check CHECK (type IN ('consultation', 'newsletter', 'kundli', 'photos'));
ALTER TABLE leads ADD COLUMN product text;
