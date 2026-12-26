CREATE TABLE orders (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receipt           text NOT NULL UNIQUE,
  razorpay_order_id text UNIQUE,
  status            text NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'paid', 'energizing', 'dispatched', 'delivered', 'cancelled', 'refunded')),
  amount_paise      integer NOT NULL CHECK (amount_paise > 0),
  customer_name     text NOT NULL,
  phone             text NOT NULL,
  email             text NOT NULL,
  address           text NOT NULL,
  city              text NOT NULL,
  state             text NOT NULL,
  pincode           text NOT NULL,
  gotra             text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  paid_at           timestamptz,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  order_id         bigint NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  position         integer NOT NULL,
  -- no foreign key: the catalogue can be re-imported without touching past orders
  product_id       text NOT NULL,
  name             text NOT NULL,
  variant          text NOT NULL,
  unit_price_paise integer NOT NULL,
  qty              integer NOT NULL,
  PRIMARY KEY (order_id, position)
);

CREATE TABLE payments (
  razorpay_payment_id text PRIMARY KEY,
  order_id            bigint NOT NULL REFERENCES orders (id),
  amount_paise        integer NOT NULL,
  refunded_paise      integer NOT NULL DEFAULT 0,
  method              text,
  status              text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_order_id ON payments (order_id);

CREATE TABLE order_events (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id   bigint NOT NULL REFERENCES orders (id),
  old_status text,
  new_status text NOT NULL,
  actor      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_events (
  event_id    text PRIMARY KEY,
  type        text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE leads (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type       text NOT NULL CHECK (type IN ('consultation', 'newsletter', 'kundli')),
  name       text,
  phone      text,
  email      text,
  birth      text,
  focus      text,
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE email_queue (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dedupe_key      text NOT NULL UNIQUE,
  -- NULL means the shop owner, looked up when the email is sent
  recipient       text,
  reply_to        text,
  subject         text NOT NULL,
  body            text NOT NULL,
  attempts        integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz,
  last_error      text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_queue_unsent ON email_queue (next_attempt_at) WHERE sent_at IS NULL;
