/* Satvik Urja: admin edits (text, photo, link, colour, hide) applied on every page */
(function () {
  const KEY = 'satvikurja_content';
  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const blank = () => ({ text: {}, src: {}, href: {}, css: {} });
  const pub = window.SITE_CONTENT;
  let data = blank();
  try {
    // a newly published file replaces what this browser had
    if (!window.CATALOG && pub && read('satvikurja_published') !== String(pub.version)) {
      Object.entries(pub.store || {}).forEach(([k, v]) => localStorage.setItem(k, v));
      localStorage.setItem('satvikurja_published', String(pub.version));
    }
    Object.assign(data, JSON.parse(window.siteStore(KEY) || (!window.CATALOG && pub && pub.store && pub.store[KEY]) || '{}'));
  } catch (e) { if (!window.CATALOG && pub && pub.store && pub.store[KEY]) Object.assign(data, JSON.parse(pub.store[KEY])); }

  const page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'admin.html') return;
  const pick = (type, key) => (data[type][page] || {})[key] ?? (data[type]['*'] || {})[key];
  const skip = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest('script,style,[data-kx-ui]');

  function text(n) {
    if (skip(n)) return;
    if (n.__kxn !== n.nodeValue) n.__kxo = n.nodeValue;
    const key = n.__kxo.trim(); if (!key) return;
    const to = pick('text', key);
    const next = to == null ? n.__kxo : n.__kxo.replace(key, () => to);
    n.__kxn = next;
    if (n.nodeValue !== next) n.nodeValue = next;
  }
  function attr(el, name, type) {
    const now = el.getAttribute(name); if (now == null || skip(el)) return;
    const o = (el.__kx = el.__kx || {})[name] || (el.__kx[name] = {});
    if (o.applied !== now) o.original = now;
    const next = pick(type, o.original) ?? o.original;
    o.applied = next;
    if (now !== next) el.setAttribute(name, next);
  }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || skip(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) text(w.currentNode);
    [root, ...root.querySelectorAll('img,video,source,a,input,textarea')].forEach((el) => {
      if (el.matches('img,video,source')) attr(el, 'src', 'src');
      if (el.matches('a')) attr(el, 'href', 'href');
      if (el.matches('input,textarea')) attr(el, 'placeholder', 'text');
    });
  }
  const style = document.createElement('style');
  function paint() {
    const rules = { ...(data.css['*'] || {}), ...(data.css[page] || {}) };
    style.textContent = Object.entries(rules).map(([sel, r]) => {
      const d = [];
      if (r.color) d.push(`color:${r.color}!important`, `-webkit-text-fill-color:${r.color}!important`);
      if (r.background) d.push(`background:${r.background}!important`);
      if (r.hidden) d.push('display:none!important');
      return d.length ? `${sel}{${d.join(';')}}` : '';
    }).join('\n');
  }
  function start() {
    document.head.append(style); paint(); walk(document.body);
    new MutationObserver((list) => list.forEach((m) => {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') text(m.target);
      else walk(m.target);
    })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src', 'href', 'placeholder'] });
    if (window.name === 'kxedit' && adminPage()) editor();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* ---- click-to-edit, only inside the admin panel frame ---- */
  // The admin page around this frame, if there is one. It keeps the draft.
  function adminPage() {
    try { return window.parent !== window && window.parent.adminDraft ? window.parent : null; } catch (e) { return null; }
  }
  // The admin page reports a failed save itself.
  function save() { adminPage()?.adminSaveDraft(KEY, JSON.stringify(data)); return true; }
  function selector(el) {
    const parts = [];
    while (el && el !== document.body) {
      if (el.id && !/\d{3,}/.test(el.id)) { parts.unshift('#' + CSS.escape(el.id)); return parts.join('>'); }
      let i = 1, s = el; while ((s = s.previousElementSibling)) if (s.tagName === el.tagName) i++;
      parts.unshift(`${el.tagName.toLowerCase()}:nth-of-type(${i})`); el = el.parentElement;
    }
    return 'body>' + parts.join('>');
  }
  const mk = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  function editor() {
    let on = true, panel = null, marked = null;
    const css = mk('style', { textContent: `.kxe-ui,.kxe-ui *{box-sizing:border-box;font:400 13px/1.4 Roboto,sans-serif;color:#181818;-webkit-text-fill-color:currentColor;text-align:left;letter-spacing:0;text-transform:none}
.kxe-toggle{position:fixed;left:10px;top:10px;z-index:100000;background:#14773F;color:#FFFFFF!important;border:2px solid #FFFFFF;border-radius:20px;padding:8px 14px;cursor:pointer;box-shadow:0 4px 14px rgba(0, 0, 0,.4)}
.kxe-panel{position:fixed;right:10px;top:10px;bottom:10px;width:min(330px,calc(100vw - 20px));overflow:auto;z-index:100001;background:#FFFFFF;border:2px solid #F4DB18;border-radius:12px;padding:14px;box-shadow:0 14px 40px rgba(0, 0, 0,.45)}
.kxe-panel label{display:block;font-weight:700;margin:12px 0 4px}
.kxe-panel textarea,.kxe-panel input:not([type=color]):not([type=checkbox]){width:100%;border:1px solid #BBBBBB;border-radius:6px;padding:7px;background:#FFFFFF}
.kxe-panel button{border:1px solid #BBBBBB;background:#F6F6F7;border-radius:6px;padding:8px 12px;cursor:pointer;margin:6px 6px 0 0}
.kxe-panel .kxe-save{background:#F4DB18;border-color:#F4DB18;color:#FFFFFF;font-weight:700}
.kxe-panel img{max-width:100%;max-height:110px;border-radius:6px;display:block;margin-bottom:4px}
.kxe-mark{outline:3px dashed #F4DB18!important;outline-offset:2px}` });
    const toggle = mk('button', { type: 'button', className: 'kxe-ui kxe-toggle', textContent: '✏️ Edit mode ON' });
    toggle.dataset.kxUi = '';
    toggle.onclick = () => { on = !on; toggle.textContent = on ? '✏️ Edit mode ON' : '👆 Ghoomne ka mode (click = website chalegi)'; close(); };
    document.head.append(css); document.body.append(toggle);
    function close() { panel?.remove(); panel = null; marked?.classList.remove('kxe-mark'); marked = null; }

    function open(el) {
      close(); marked = el; el.classList.add('kxe-mark');
      const jobs = [];
      panel = mk('div', { className: 'kxe-ui kxe-panel' }, mk('b', { textContent: 'Is hisse ko badlein' }));
      panel.dataset.kxUi = '';
      const everywhere = mk('input', { type: 'checkbox' });
      const scope = () => (everywhere.checked ? '*' : page);
      const set = (type, key, value) => {
        const s = scope();
        if (s === '*') delete (data[type][page] || {})[key];
        const bag = (data[type][s] = data[type][s] || {});
        if (value === key) delete bag[key]; else bag[key] = value;
      };
      const field = (label, type, key, value, rows) => {
        const input = mk(rows ? 'textarea' : 'input', rows ? { rows } : {}); input.value = value;
        panel.append(mk('label', { textContent: label }), input);
        jobs.push(() => { if (input.value !== value) set(type, key, input.value); });
        return input;
      };
      const nodes = [];
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (w.nextNode() && nodes.length < 25) if (w.currentNode.nodeValue.trim() && !skip(w.currentNode)) nodes.push(w.currentNode);
      nodes.forEach((n, i) => { const v = n.nodeValue.trim(); field(`Text ${i + 1}`, 'text', (n.__kxo ?? n.nodeValue).trim(), v, v.length > 40 ? 3 : 1); });
      const inputs = el.matches('input,textarea') ? [el] : [];
      inputs.forEach((x) => x.placeholder && field('Box ka hint', 'text', x.__kx?.placeholder?.original ?? x.placeholder, x.placeholder));

      const media = [...(el.matches('img,video') ? [el] : el.querySelectorAll('img,video'))].slice(0, 8);
      media.forEach((m) => {
        const original = m.__kx?.src?.original ?? m.getAttribute('src'); if (!original) return;
        const now = m.getAttribute('src'), isImg = m.tagName === 'IMG';
        panel.append(mk('label', { textContent: isImg ? 'Photo' : 'Video' }));
        if (isImg) panel.append(mk('img', { src: now }));
        const input = mk('input', { value: now.startsWith('data:') ? '' : now, placeholder: 'assets/photo.jpg ya link' });
        const file = mk('input', { type: 'file', accept: 'image/*' });
        let picked = null;
        file.onchange = async () => {
          const host = adminPage();
          if (!file.files[0] || !host) return;
          // Save waits until the photo is on the server.
          const saveButton = panel.querySelector('.kxe-save');
          picked = null; saveButton.disabled = true; saveButton.textContent = 'Photo upload ho rahi hai…';
          try { picked = await host.adminUpload(await host.adminShrink(file.files[0])); }
          catch (e) { alert(`Photo upload nahi hui: ${e.message}`); file.value = ''; }
          finally { saveButton.disabled = false; saveButton.textContent = 'Save'; }
        };
        panel.append(input); if (isImg) panel.append(file);
        jobs.push(() => { const v = picked || input.value.trim(); if (v && v !== now) set('src', original, v); });
      });
      const a = el.closest('a');
      if (a) { const o = a.__kx?.href?.original ?? a.getAttribute('href'); if (o != null) field('Link (click karne par kahan jaye)', 'href', o, a.getAttribute('href')); }

      const sel = selector(el);
      const rule = { ...((data.css[page] || {})[sel] || {}) };
      const colour = (label, prop) => {
        const c = mk('input', { type: 'color', value: rule[prop] || '#FFFFFF' });
        c.oninput = () => { rule[prop] = c.value; };
        panel.append(mk('label', { textContent: label }), c);
      };
      colour('Text ka rang', 'color'); colour('Peeche ka rang', 'background');
      const commit = () => {
        jobs.forEach((j) => j());
        if (Object.keys(rule).length) (data.css[page] = data.css[page] || {})[sel] = rule;
        if (save()) { paint(); walk(document.body); close(); }
      };
      const btn = (label, fn, cls) => mk('button', { type: 'button', textContent: label, className: cls || '', onclick: fn });
      const row = mk('label', {}, everywhere, ' Text/photo/link sabhi pages par badlo');
      panel.append(row, btn('Save', commit, 'kxe-save'),
        btn('Ye hissa chhupao', () => { rule.hidden = true; commit(); }),
        btn('Bada hissa chuno', () => { if (el.parentElement && el.parentElement !== document.body) open(el.parentElement); }),
        btn('Rang wapas', () => { delete (data.css[page] || {})[sel]; save(); paint(); close(); }),
        btn('Band karein', close));
      document.body.append(panel);
    }
    ['click', 'submit'].forEach((type) => addEventListener(type, (e) => {
      if (!on || e.target.closest?.('[data-kx-ui]')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (type === 'click') open(e.target.closest('svg') ? e.target.closest('svg').parentElement : e.target);
    }, true));
  }
})();
