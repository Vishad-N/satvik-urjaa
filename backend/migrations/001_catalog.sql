CREATE TABLE products (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  category    text NOT NULL,
  price_paise integer NOT NULL CHECK (price_paise > 0),
  mrp_paise   integer NOT NULL CHECK (mrp_paise > 0),
  active      boolean NOT NULL DEFAULT true,
  position    integer NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE product_variants (
  product_id text NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  position   integer NOT NULL,
  name       text NOT NULL,
  active     boolean NOT NULL DEFAULT true,
  UNIQUE (product_id, name)
);

CREATE TABLE media_items (
  id         text PRIMARY KEY,
  type       text NOT NULL CHECK (type IN ('reel', 'video')),
  title      text NOT NULL,
  product_id text REFERENCES products (id) ON DELETE SET NULL,
  active     boolean NOT NULL DEFAULT true,
  position   integer NOT NULL,
  details    jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE site_content (
  version      bigint PRIMARY KEY,
  store        jsonb NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);
