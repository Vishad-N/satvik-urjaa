// The published page edits an admin may change. Products, reels and videos are
// not among them: those come from their own tables. Also listed in migration 003.
export const CONTENT_KEYS = ['satvikurja_content', 'satvikurja_admin_settings', 'satvikurja_admin_menus',
  'satvikurja_admin_subcats', 'satvikurja_admin_pdp_custom'];

export const isJson = (value) => {
  if (typeof value !== 'string' || !value.isWellFormed()) return false;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
};

export const allowedContent = (store) =>
  Object.fromEntries(Object.entries(store ?? {}).filter(([key, value]) => CONTENT_KEYS.includes(key) && isJson(value)));
