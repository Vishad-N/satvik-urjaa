-- A private token per order, for the buyer's tracking link
ALTER TABLE orders ADD COLUMN track_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE;

CREATE TABLE reviews (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- no foreign key, for the same reason as order_items
  product_id text NOT NULL,
  author     text NOT NULL,
  city       text NOT NULL DEFAULT '',
  rating     integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title      text NOT NULL,
  body       text NOT NULL,
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  -- set means the writer is a verified buyer
  order_id   bigint REFERENCES orders (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE UNIQUE INDEX reviews_order_product ON reviews (order_id, product_id) WHERE order_id IS NOT NULL;
CREATE INDEX reviews_approved ON reviews (product_id, id DESC) WHERE status = 'approved';
