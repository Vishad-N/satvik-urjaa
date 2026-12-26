/* Published page edits come from the server (window.CATALOG). siteStore() is the one way pages read them. */
window.siteStore = function (key) {
  // The admin panel's preview frames show the draft that is being edited.
  if (window.name === 'kxedit' || window.name === 'kxpreview') {
    try {
      const draft = window.parent !== window && window.parent.adminDraft;
      if (draft) return draft[key] ?? null;
    } catch (e) { /* not inside our admin panel */ }
  }
  if (window.CATALOG) return window.CATALOG.siteContent?.store?.[key] ?? null;
  try { return localStorage.getItem(key); } catch (e) { return null; }
};
window.SITE_CONTENT = window.CATALOG ? window.CATALOG.siteContent : null;
