CREATE TABLE admin_users (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- always stored in lower case
  email                text NOT NULL UNIQUE CHECK (email = lower(email)),
  name                 text NOT NULL,
  password_hash        text NOT NULL,
  role                 text NOT NULL CHECK (role IN ('owner', 'staff')),
  active               boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  failed_logins        integer NOT NULL DEFAULT 0,
  locked_until         timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  token_hash   text PRIMARY KEY,
  user_id      bigint NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL
);
CREATE INDEX admin_sessions_user_id ON admin_sessions (user_id);

-- ids and slugs only: no personal data
CREATE TABLE admin_audit (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint REFERENCES admin_users (id) ON DELETE SET NULL,
  action     text NOT NULL,
  target     text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE content_draft (
  id         integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store      jsonb NOT NULL DEFAULT '{}',
  revision   integer NOT NULL DEFAULT 0,
  updated_by bigint REFERENCES admin_users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO content_draft (id, store)
SELECT 1, coalesce(jsonb_object_agg(e.key, e.value), '{}')
  FROM jsonb_each((SELECT store FROM site_content ORDER BY version DESC LIMIT 1)) e
 WHERE e.key IN ('satvikurja_content', 'satvikurja_admin_settings', 'satvikurja_admin_menus',
                 'satvikurja_admin_subcats', 'satvikurja_admin_pdp_custom');

ALTER TABLE site_content ADD COLUMN published_by bigint REFERENCES admin_users (id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN tracking_number text, ADD COLUMN courier text;
ALTER TABLE leads ADD COLUMN notes text;
ALTER TABLE payments ADD COLUMN refund_requested_at timestamptz;
ALTER TABLE media_items ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
