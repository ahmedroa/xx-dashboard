// The side bar, the pages, and the one `db` they all read.
//
// db is built once when the page opens (js/core/source.js) and kept while you move between
// pages, like Mokhtas's single /api/accounts read: moving around reads nothing new.
// "تحديث الأرقام" rebuilds it around the present minute.
(function () {
  const XD = window.XD;
  const { h, bidi, n, clock } = XD.f;
  const $ = id => document.getElementById(id);

  const GROUPS = ['عام', 'التشغيل', 'العملاء', 'الكتالوج والمال', 'التحكم والتطبيقان'];
  const pages = XD.pages;

  let db = null;
  let current = null;

  const ctx = {
    get db() { return db; },
    go(page) { location.hash = '#' + page; },
    rerender() { render(true); },
    toast: (...a) => XD.ui.toast(...a),
  };
  XD.ctx = ctx;

  function buildNav() {
    const byGroup = {};
    for (const [key, p] of Object.entries(pages)) (byGroup[p.group] = byGroup[p.group] || []).push([key, p]);
    $('nav').innerHTML = GROUPS.filter(g => byGroup[g]).map(g => `<p class="nav-group">${h(g)}</p>` + byGroup[g].map(([key, p]) => {
      const c = p.count ? p.count(db) : 0;
      return `<a href="#${key}" data-page="${key}">${XD.icon(p.icon, 18)}<span>${h(p.title)}</span>${c ? `<span class="count" aria-label="${h(c + ' تحتاج انتباهاً')}">${h(n(c))}</span>` : ''}</a>`;
    }).join('')).join('');
    markNav();
  }
  function markNav() {
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.page === current));
  }

  function route() {
    const raw = decodeURIComponent(location.hash.slice(1)) || 'overview';
    const [key, ...rest] = raw.split('/');
    return { key: pages[key] ? key : 'overview', arg: rest.join('/') || '' };
  }

  function render(keepScroll = false) {
    if (!db) return;
    const { key, arg } = route();
    const y = window.scrollY;
    current = key;
    const p = pages[key];
    const page = $('page');
    try {
      const node = p.render(ctx, arg);
      page.replaceChildren(node);
    } catch (err) {
      console.error(err);
      page.innerHTML = `<div class="callout bad">${XD.icon('warn', 18)}<div>تعذّر عرض هذه الصفحة: ${h(err.message)}</div></div>`;
    }
    document.title = `${p.title} · لوحة xx`;
    buildNav();
    if (keepScroll) window.scrollTo(0, y); else { window.scrollTo(0, 0); page.focus({ preventScroll: true }); }
  }

  function boot() {
    const t0 = performance.now();
    db = XD.source.build();
    $('stamp').innerHTML = `بُنيت الأرقام ${clock(db.now)} · ${bidi(Math.round(performance.now() - t0))} ms`;
    render();
  }

  /* ---------- delegated behaviour ---------- */
  // data-go: a page ("orders/pending") or one thing ("@order:O-12").
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-go]');
    if (!el) return;
    // A button or link inside a clickable row does its own thing, not the row's.
    const inner = e.target.closest('button,a,select,input,textarea');
    if (inner && inner !== el && el.contains(inner)) return;
    const go = el.dataset.go;
    if (go.startsWith('@')) {
      const [kind, id] = go.slice(1).split(':');
      if (XD.open[kind]) XD.open[kind](id);
    } else ctx.go(go);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest('[data-go][tabindex]');
    if (el) { e.preventDefault(); el.click(); }
  });

  // Tooltips: any element with data-tip.
  const tip = $('tip');
  let tipEl = null;
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-tip]');
    tipEl = el;
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.dataset.tip.replace(/[⁦-⁩]/g, '');
    tip.hidden = false;
  });
  document.addEventListener('mousemove', e => {
    if (!tipEl) return;
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 16;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 12;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });
  document.addEventListener('scroll', () => { tip.hidden = true; tipEl = null; }, true);

  window.addEventListener('hashchange', () => { XD.ui.closeDrawer(); render(); });
  document.addEventListener('DOMContentLoaded', () => {
    $('refresh').addEventListener('click', () => { boot(); XD.ui.toast('أعدنا بناء الأرقام حول هذه الدقيقة'); });
    setTimeout(boot, 20);
  });
})();
