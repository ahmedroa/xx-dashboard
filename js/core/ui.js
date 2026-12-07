// The pieces every page is made of: head, sections, cards, tiles, badges, the table with its
// search, filters, sort, pages and CSV, the drawer, the confirm sheet and the toast.
// The look is the customer app's own (lib/app/tokens.dart): warm stone grounds, white panels,
// one orange for every action, no borders around panels: depth comes from the grounds.
(function () {
  const XD = window.XD;
  const { h, bidi, n } = XD.f;
  const $ = id => document.getElementById(id);

  const ui = {};

  ui.el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  ui.page = html => ui.el(`<div class="page-inner">${html}</div>`);
  ui.empty = text => `<p class="empty">${h(text)}</p>`;
  ui.demo = (title = 'تجريبي') => `<span class="demo-tag" data-tip="أرقام تشغيل تجريبية: لا خادم بعد، فاللوحة تبنيها بقواعد التطبيقين وكتالوجهما الحقيقي. اقرأ «المصدر» تحت كل عنوان.">${XD.icon('flag', 13)}${h(title)}</span>`;
  ui.real = (title = 'من التطبيق') => `<span class="real-tag" data-tip="من كود التطبيقين كما هو: يتجدد بـ tool/refresh.sh">${XD.icon('code', 13)}${h(title)}</span>`;

  ui.head = (title, sub, right = '', tag = ui.demo()) => `
    <header class="page-head">
      <div><h1>${h(title)} ${tag}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
      <div class="head-right">${right}</div>
    </header>`;

  ui.section = (title, body, note = '', right = '') => `
    <section class="section">
      <div class="section-head"><div><h2>${h(title)}</h2>${note ? `<p class="note">${note}</p>` : ''}</div>${right ? `<div>${right}</div>` : ''}</div>
      ${body}
    </section>`;

  ui.card = (body, { title = '', sub = '', right = '', cls = '' } = {}) => `
    <div class="card ${cls}">
      ${title ? `<div class="card-head"><div><h3>${h(title)}</h3>${sub ? `<p class="note">${sub}</p>` : ''}</div>${right}</div>` : ''}
      ${body}
    </div>`;

  /** A chart card with its table view (dataviz: no value by hover alone). table = {cols, rows} */
  let vizSeq = 0;
  ui.viz = ({ title, sub = '', chart, table, cls = '' }) => {
    const id = 'viz' + (++vizSeq);
    const tbl = table ? `<div class="viz-table" id="${id}-t" hidden><table class="tbl compact"><thead><tr>${table.cols.map(c => `<th>${h(c)}</th>`).join('')}</tr></thead><tbody>${table.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const btn = table ? `<button class="btn ghost sm" data-viz="${id}" aria-pressed="false">${XD.icon('table', 15)}جدول</button>` : '';
    return ui.card(`<div id="${id}-c">${chart}</div>${tbl}`, { title, sub, right: btn, cls });
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-viz]');
    if (!b) return;
    const id = b.dataset.viz;
    const t = document.getElementById(id + '-t'), c = document.getElementById(id + '-c');
    const on = t.hidden;
    t.hidden = !on; c.hidden = on;
    b.setAttribute('aria-pressed', on);
    b.innerHTML = on ? `${XD.icon('chart', 15)}رسم` : `${XD.icon('table', 15)}جدول`;
  });

  /** Number tiles. item = {label, value, sub?, delta?, icon?, tone?, go?, tip?} */
  ui.tiles = (items, cls = '') => `<div class="tiles ${cls}">${items.map(t => `
    <div class="tile${t.go ? ' link' : ''}${t.tone ? ' tone-' + t.tone : ''}"${t.go ? ` data-go="${h(t.go)}" role="link" tabindex="0"` : ''}${t.tip ? ` data-tip="${h(t.tip)}"` : ''}>
      <div class="tile-top">${t.icon ? `<span class="tile-ic">${XD.icon(t.icon, 16)}</span>` : ''}<span class="tile-label">${h(t.label)}</span></div>
      <div class="tile-value">${t.value}</div>
      ${t.delta ? `<div class="tile-delta">${t.delta}</div>` : ''}
      ${t.sub ? `<div class="tile-sub">${t.sub}</div>` : ''}
    </div>`).join('')}</div>`;

  ui.badge = (text, tone = 'neutral', icon = '') => `<span class="badge ${tone}">${icon ? XD.icon(icon, 13) : ''}${h(text)}</span>`;
  ui.status = (map, key) => { const s = map[key]; return s ? ui.badge(s.ar, s.tone, s.icon) : ui.badge(key); };
  ui.stars = v => (v == null ? XD.f.dash : `<span class="stars" aria-label="${v} من 5">${XD.icon('star', 13, 'star')}${bidi(XD.f.n1(v))}</span>`);

  ui.readout = pairs => `<dl class="readout">${pairs.filter(Boolean).map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  ui.source = text => `<p class="source">${XD.icon('info', 14)}<span>${text}</span></p>`;
  ui.callout = (text, tone = 'info', icon = 'info') => `<div class="callout ${tone}">${XD.icon(icon, 18)}<div>${text}</div></div>`;
  ui.btn = (label, attrs = '', kind = 'secondary', icon = '') => `<button class="btn ${kind}" ${/\btype=/.test(attrs) ? '' : 'type="button" '}${attrs}>${icon ? XD.icon(icon, 16) : ''}${h(label)}</button>`;
  ui.link = (label, go) => `<a class="row-link" href="#${h(go)}">${label}</a>`;
  ui.thumb = (src, alt = '') => (src ? `<img class="thumb" src="${h(src)}" alt="${h(alt)}" loading="lazy">` : `<span class="thumb ph">${XD.icon('image', 16)}</span>`);
  ui.avatar = (name, src) => src ? `<img class="avatar" src="${h(src)}" alt="" loading="lazy">` : `<span class="avatar ini" style="--hue:${[...String(name)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 5, 7)}">${h(String(name).trim().charAt(0))}</span>`;

  /* ---------- the table ----------
     cols: [{key, label, cell(row) → html, sort(row) → value, csv(row) → text, num?, cls?}]
     filters: [{key, label, options: [[value, label]], test(row, value)}] */
  ui.table = ({ rows, cols, search, filters = [], pageSize = 25, onRow, csv, empty = 'لا صفوف.', sortBy, sortDir = -1, id = '' }) => {
    const state = { q: '', f: {}, sort: sortBy || null, dir: sortDir, page: 0 };
    const node = ui.el(`<div class="table-box"${id ? ` id="${h(id)}"` : ''}>
      <div class="table-tools">
        ${search ? `<label class="search">${XD.icon('search', 16)}<input type="search" placeholder="${h(search.placeholder || 'ابحث')}" aria-label="${h(search.placeholder || 'ابحث')}"></label>` : ''}
        ${filters.map(f => `<label class="select"><span class="sr">${h(f.label)}</span><select data-f="${h(f.key)}"><option value="">${h(f.label)}: الكل</option>${f.options.map(([v, l]) => `<option value="${h(v)}">${h(l)}</option>`).join('')}</select></label>`).join('')}
        <span class="table-count muted"></span>
        ${csv ? `<button class="btn ghost sm" data-csv type="button">${XD.icon('download', 15)}CSV</button>` : ''}
      </div>
      <div class="table-scroll"><table class="tbl"><thead><tr>${cols.map(c => `<th${c.sort ? ` data-sort="${h(c.key)}" tabindex="0" role="button"` : ''} class="${c.num ? 'num' : ''} ${c.cls || ''}">${h(c.label)}${c.sort ? `<span class="sort-ic"></span>` : ''}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
      <div class="pager"></div>
    </div>`);
    const tbody = node.querySelector('tbody');
    const view = () => {
      let out = rows;
      if (state.q && search) {
        const q = norm(state.q);
        out = out.filter(r => norm(search.text(r)).includes(q));
      }
      for (const f of filters) {
        const v = state.f[f.key];
        if (v) out = out.filter(r => f.test(r, v));
      }
      if (state.sort) {
        const c = cols.find(x => x.key === state.sort);
        if (c && c.sort) out = out.slice().sort((a, b) => { const x = c.sort(a), y = c.sort(b); return (x > y ? 1 : x < y ? -1 : 0) * state.dir; });
      }
      return out;
    };
    const draw = () => {
      const all = view();
      const pages = Math.max(1, Math.ceil(all.length / pageSize));
      state.page = Math.min(state.page, pages - 1);
      const slice = all.slice(state.page * pageSize, state.page * pageSize + pageSize);
      tbody.innerHTML = slice.length ? slice.map((r, i) => `<tr data-i="${state.page * pageSize + i}"${onRow ? ' class="click" tabindex="0"' : ''}>${cols.map(c => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.cell(r)}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${cols.length}" class="empty-cell">${h(empty)}</td></tr>`;
      node.querySelector('.table-count').innerHTML = `${bidi(n(all.length))} صفاً`;
      node.querySelector('.pager').innerHTML = pages > 1 ? `<button class="btn ghost sm" data-p="-1" ${state.page ? '' : 'disabled'}>${XD.icon('chevR', 15)}السابق</button><span class="muted">صفحة ${bidi(state.page + 1)} من ${bidi(pages)}</span><button class="btn ghost sm" data-p="1" ${state.page < pages - 1 ? '' : 'disabled'}>التالي${XD.icon('chevL', 15)}</button>` : '';
      node.querySelectorAll('th[data-sort]').forEach(th => {
        th.classList.toggle('sorted', th.dataset.sort === state.sort);
        th.querySelector('.sort-ic').textContent = th.dataset.sort === state.sort ? (state.dir > 0 ? '↑' : '↓') : '';
      });
      node._rows = all;
    };
    const s = node.querySelector('input[type=search]');
    if (s) s.addEventListener('input', () => { state.q = s.value; state.page = 0; draw(); });
    node.querySelectorAll('select[data-f]').forEach(sel => sel.addEventListener('change', () => { state.f[sel.dataset.f] = sel.value; state.page = 0; draw(); }));
    node.querySelectorAll('th[data-sort]').forEach(th => {
      const go = () => { if (state.sort === th.dataset.sort) state.dir *= -1; else { state.sort = th.dataset.sort; state.dir = -1; } draw(); };
      th.addEventListener('click', go);
      th.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    node.querySelector('.pager').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { state.page += +b.dataset.p; draw(); } });
    if (onRow) {
      const open = tr => { const r = node._rows[+tr.dataset.i]; if (r) onRow(r); };
      tbody.addEventListener('click', e => { if (e.target.closest('a,button')) return; const tr = e.target.closest('tr[data-i]'); if (tr) open(tr); });
      tbody.addEventListener('keydown', e => { if (e.key === 'Enter') { const tr = e.target.closest('tr[data-i]'); if (tr) open(tr); } });
    }
    const csvBtn = node.querySelector('[data-csv]');
    if (csvBtn) csvBtn.addEventListener('click', () => ui.csv(csv.name, cols.filter(c => c.csv), node._rows));
    node.setFilter = (key, value) => { state.f[key] = value; const sel = node.querySelector(`select[data-f="${key}"]`); if (sel) sel.value = value; state.page = 0; draw(); };
    draw();
    return node;
  };
  const norm = s => String(s ?? '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ً-ْ⁦-⁩]/g, '');

  /** CSV with a BOM, so Excel opens the Arabic right. */
  ui.csv = (name, cols, rows) => {
    const q = v => { const s = String(v ?? '').replace(/[⁦-⁩]/g, ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const text = '﻿' + [cols.map(c => q(c.label)).join(','), ...rows.map(r => cols.map(c => q(c.csv(r))).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = `${name}-${XD.f.dayKey(XD.f.nowWall())}.csv`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    ui.toast(`نزّلنا ${rows.length.toLocaleString('en-US')} صفاً`);
  };

  /* ---------- the drawer: one entity in full ---------- */
  const stack = [];
  ui.drawer = (html, wire) => {
    const d = $('drawer');
    stack.push({ html, wire });
    show(d, html, wire);
  };
  function show(d, html, wire) {
    d.innerHTML = `<div class="drawer-inner"><div class="drawer-bar">${stack.length > 1 ? `<button class="btn ghost sm" data-back>${XD.icon('chevR', 16)}رجوع</button>` : '<span></span>'}<button class="icon-btn" data-close aria-label="إغلاق">${XD.icon('x', 20)}</button></div><div class="drawer-body">${html}</div></div>`;
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    d.querySelector('[data-close]').onclick = () => ui.closeDrawer();
    const back = d.querySelector('[data-back]');
    if (back) back.onclick = () => { stack.pop(); const top = stack[stack.length - 1]; show(d, top.html, top.wire); };
    if (wire) wire(d.querySelector('.drawer-body'));
  }
  ui.redrawDrawer = html => { const top = stack[stack.length - 1]; if (!top) return; top.html = html; show($('drawer'), html, top.wire); };
  ui.closeDrawer = () => { stack.length = 0; const d = $('drawer'); if (d.open) d.close(); };
  document.addEventListener('DOMContentLoaded', () => {
    const d = $('drawer');
    d.addEventListener('click', e => { if (e.target === d) ui.closeDrawer(); });
    d.addEventListener('cancel', e => { e.preventDefault(); ui.closeDrawer(); });
  });

  /* ---------- confirm: a sheet that says exactly what will happen ---------- */
  ui.confirm = ({ title, body, ok = 'تأكيد', danger = false, fields = '' }) => new Promise(resolve => {
    const d = $('confirm');
    d.innerHTML = `<form method="dialog" class="confirm-box"><h2>${h(title)}</h2><div class="confirm-body">${body}</div>${fields}<div class="confirm-actions"><button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${h(ok)}</button><button class="btn ghost" value="cancel" formnovalidate>تراجع</button></div></form>`;
    d.returnValue = '';
    d.showModal();
    const first = d.querySelector('input,select,textarea');
    if (first) first.focus();
    d.onclose = () => {
      const data = {};
      d.querySelectorAll('[name]').forEach(el => { data[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
      resolve(d.returnValue === 'ok' ? data : null);
    };
  });

  let toastTimer;
  ui.toast = (msg, bad = false) => {
    const t = $('toast');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.innerHTML = XD.icon(bad ? 'warn' : 'ok', 18) + `<span>${h(msg)}</span>`;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3000);
  };

  /** A page head that carries the shared period chips, and the line that says what it covers. */
  ui.phead = (db, title, sub, tag) => ui.head(title, sub, XD.period.chips(), tag) + `<p class="range-line">${XD.period.rangeLine(XD.period.windowOf(db), db)}</p>`;
  /** The page node, with its period chips wired to redraw it. */
  ui.mount = (html, ctx, wire) => {
    const node = ui.page(html);
    XD.period.wire(node, () => ctx.rerender());
    if (wire) wire(node);
    return node;
  };
  /** The change of a rate, in points: "أعلى بـ1.4 نقطة". */
  ui.dPts = (cur, prev, good = 'up', scale = 100, digits = 1) => {
    if (cur == null || prev == null) return '';
    const d = (cur - prev) * scale;
    if (Math.abs(d) < Math.pow(10, -digits) / 2) return '<span class="delta flat">مثل الفترة السابقة</span>';
    const up = d > 0;
    const tone = good === 'none' ? 'flat' : up === (good === 'up') ? 'good' : 'bad';
    return `<span class="delta ${tone}">${XD.icon(up ? 'up' : 'down', 14)}${up ? 'أعلى' : 'أقل'} بـ${bidi(Math.abs(d).toFixed(digits))} ${scale === 100 ? 'نقطة' : ''}</span>`;
  };

  XD.ui = ui;

  // The pages register here (js/views/*), main.js builds the side bar from them.
  XD.pages = {};
  XD.views = { add(key, def) { XD.pages[key] = def; } };
})();
