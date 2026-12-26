/* Admin panel: full website editor, all product/reel/video fields, publish */
(function () {
  const nav = document.querySelector('.admin-nav'), main = document.querySelector('.admin-main');
  if (!nav || !main) return;
  const mk = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const css = mk('style', { textContent: `.ed-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.ed-bar select{padding:9px;border-radius:8px;border:1px solid #CCCCCC}
.ed-frame{display:block;margin:0 auto;width:100%;height:78vh;border:2px solid #F4DB18;border-radius:12px;background:#FFFFFF}
.ed-help{font-size:.85rem;color:#5A5A5A;margin-bottom:12px;line-height:1.6}
.ed-item{border:1px solid #D5D5D5;border-radius:10px;margin-bottom:8px;padding:10px 12px;background:#FFFFFF}
.ed-item summary{cursor:pointer;font-weight:700}
.ed-item label{display:block;font-size:.76rem;font-weight:700;margin:10px 0 4px}
.ed-item input,.ed-item textarea{width:100%;padding:8px;border:1px solid #CCCCCC;border-radius:6px;font:inherit}
@media(max-width:800px){body{grid-template-columns:1fr!important}.admin-sidebar{position:static!important;height:auto!important}.admin-main{padding:16px!important}}` });
  document.head.append(css);

  function tab(id, label, title) {
    const btn = mk('button', { type: 'button', className: 'admin-tab-btn', textContent: label });
    btn.dataset.tab = id;
    const section = mk('section', { className: 'admin-section', id: 'tab-' + id });
    btn.onclick = () => { window.switchAdminTab(id); document.getElementById('adminPageTitle').textContent = title; };
    nav.append(btn); main.append(section);
    return [btn, section];
  }
  const button = (label, fn, cls = 'btn-sm-outline') => mk('button', { type: 'button', textContent: label, className: cls, onclick: fn });
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { alert('Browser ki jagah bhar gayi hai. Photo ko assets folder mein rakh kar uska naam likhein.'); return false; } };

  /* 1. visual editor */
  const [pageBtn, pageTab] = tab('siteedit', '✏️ Poori Website Edit', 'Poori Website Edit');
  const pages = [['index.html', 'Home'], ...(window.PRODUCTS || []).map((p) => ['product.html?id=' + p.id, 'Product: ' + p.name]),
    ['category.html', 'Category'], ['rudraksha.html', 'Rudraksha'], ['finder.html', 'Finder'], ['numerology.html', 'Numerology'], ['rashi.html', 'Rashi'], ['about.html', 'About']];
  const select = mk('select', {}, ...pages.map(([v, t]) => mk('option', { value: v, textContent: t })));
  const frame = mk('iframe', { name: 'kxedit', className: 'ed-frame', title: 'Website editor' });
  const load = () => { frame.src = select.value; };
  select.onchange = load;
  pageBtn.addEventListener('click', () => { if (!frame.getAttribute('src')) load(); });
  pageTab.append(
    mk('p', { className: 'ed-help', textContent: 'Page chunein, phir website par jis cheez ko badalna hai us par click karein. Menu ya tab kholne ke liye upar-baayein wala hara button dabakar ghoomne ka mode lein.' }),
    mk('div', { className: 'ed-bar' }, select,
      button('🖥 Computer', () => { frame.style.width = '100%'; }), button('📱 Phone', () => { frame.style.width = '390px'; }),
      button('↻ Dobara load', () => frame.contentWindow.location.reload()),
      button('Sab text/photo badlav hatao', () => { if (confirm('Website Edit ke saare badlav hat jayenge. Pakka?')) { localStorage.removeItem('satvikurja_content'); load(); } }, 'btn-sm-danger')),
    frame);

  /* 2. every field of products, reels, videos */
  const [, dataTab] = tab('alldata', '🗂 Products, Reels, Videos', 'Har detail edit karein');
  [['Products', 'PRODUCTS', 'satvikurja_admin_products'], ['Reels', 'REELS', 'satvikurja_admin_reels'], ['Videos', 'VIDEOS', 'satvikurja_admin_videos']].forEach(([title, global, key]) => {
    const card = mk('div', { className: 'panel-card' });
    const draw = () => {
      let list; try { list = JSON.parse(localStorage.getItem(key)) || window[global]; } catch (e) { list = window[global]; }
      list = list || [];
      card.replaceChildren(mk('div', { className: 'panel-head' }, mk('h3', { textContent: `${title} (${list.length})` }),
        button('+ Naya jodein', () => {
          const copy = JSON.parse(JSON.stringify(list[0] || { id: '' }));
          copy.id = global.toLowerCase() + '-' + Date.now(); if ('name' in copy) copy.name = 'Naya product'; else copy.title = 'Naya item';
          if (put(key, JSON.stringify([copy, ...list]))) location.reload();
        }, 'btn-saffron')));
      list.forEach((item, index) => {
        const box = mk('details', { className: 'ed-item' }, mk('summary', { textContent: item.name || item.title || item.id }));
        const read = [];
        Object.keys(item).filter((k) => k !== 'id').forEach((k) => {
          const v = item[k], many = Array.isArray(v), long = many || String(v).length > 60;
          const input = mk(long ? 'textarea' : 'input', long ? { rows: many ? Math.max(3, v.length) : 3 } : {});
          input.value = many ? v.join('\n') : v;
          box.append(mk('label', { textContent: k + (many ? ' (har line mein ek)' : '') }), input);
          read.push(() => { item[k] = many ? input.value.split('\n').map((s) => s.trim()).filter(Boolean) : typeof v === 'number' ? Number(input.value) || 0 : input.value; });
        });
        box.append(mk('div', { className: 'ed-bar' },
          button('Save', () => { read.forEach((f) => f()); list[index] = item; if (put(key, JSON.stringify(list))) { window[global] = list; box.firstChild.textContent = item.name || item.title || item.id; alert('Save ho gaya'); } }, 'btn-saffron'),
          button('Delete', () => { if (!confirm('Is item ko delete karein?')) return; list.splice(index, 1); if (put(key, JSON.stringify(list))) location.reload(); }, 'btn-sm-danger')));
        card.append(box);
      });
    };
    draw(); dataTab.append(card);
  });

  /* 3. publish */
  const [, pubTab] = tab('publish', '🚀 Sabko dikhayein', 'Badlav sabko dikhayein');
  const keys = ['satvikurja_content', 'satvikurja_admin_products', 'satvikurja_admin_reels', 'satvikurja_admin_videos', 'satvikurja_admin_settings',
    'satvikurja_admin_menus', 'satvikurja_admin_subcats', 'satvikurja_admin_pdp_custom'];
  pubTab.append(mk('div', { className: 'panel-card' },
    mk('p', { className: 'ed-help', textContent: 'Admin mein kiye badlav pehle sirf aapke is browser mein dikhte hain. Sabko dikhane ke liye: 1) Neeche wala button dabayein. 2) Download hui site-content.js ko website folder mein purani file ki jagah rakhein. 3) Website hosting par dobara upload karein.' }),
    button('⬇ Publish file download karein', () => {
      const store = {};
      keys.forEach((k) => { const v = localStorage.getItem(k); if (v != null) store[k] = v; });
      const version = Date.now();
      const file = new Blob(['window.SITE_CONTENT = ' + JSON.stringify({ version, store }).replace(/</g, '\\u003c') + ';\n'], { type: 'text/javascript' });
      const a = mk('a', { href: URL.createObjectURL(file), download: 'site-content.js' }); a.click();
    }, 'btn-saffron')));
})();
