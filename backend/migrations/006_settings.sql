-- Razorpay and Resend keys an owner saved in the admin panel. `value` is
-- encrypted with a key that is kept on the server, never in the database.
CREATE TABLE app_settings (
  name       text PRIMARY KEY CHECK (name IN ('RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET',
                                              'RESEND_API_KEY', 'NOTIFY_EMAIL', 'NOTIFY_FROM')),
  value      text NOT NULL,
  -- the last characters of a secret, so the owner can tell which one is saved
  hint       text NOT NULL,
  updated_by bigint REFERENCES admin_users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
