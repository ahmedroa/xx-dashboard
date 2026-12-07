// One period for the whole dashboard, as in Mokhtas's panel: a chip row in the page head
// (today, 3 days, a week, a month, 3 months, all) that every number under it follows. The
// choice is one for every page: pick it here, find it there.
//
// Comparison is honest: "today" is compared with yesterday up to the same hour, not with all
// of yesterday, and every period with the same length just before it. "All" has nothing
// before it, so it shows no comparison.
(function () {
  const XD = window.XD;
  const { DAY, h, bidi, n, day } = XD.f;
  const KEY = 'xx-dashboard-period';
  const PERIODS = [
    { key: '1', days: 1, label: 'اليوم', prev: 'أمس حتى نفس الساعة' },
    { key: '3', days: 3, label: '3 أيام', prev: 'الأيام الثلاثة قبلها' },
    { key: '7', days: 7, label: 'أسبوع', prev: 'الأسبوع قبله' },
    { key: '30', days: 30, label: 'شهر', prev: 'الشهر قبله' },
    { key: '90', days: 90, label: '3 أشهر', prev: 'الأشهر الثلاثة قبلها' },
    { key: 'all', days: null, label: 'الكل', prev: '' },
  ];
  let current = (() => { try { return localStorage.getItem(KEY) || '30'; } catch { return '30'; } })();
  if (!PERIODS.some(p => p.key === current)) current = '30';

  function windowOf(db) {
    const p = PERIODS.find(x => x.key === current);
    if (!p.days) return { key: p.key, all: true, from: db.start0, to: db.now, label: p.label, days: db.history };
    const from = db.today0 - (p.days - 1) * DAY;
    const len = p.days * DAY;
    return {
      key: p.key, all: false, from, to: db.now, prevFrom: from - len, prevTo: db.now - len,
      label: p.label, prevLabel: p.prev, days: p.days,
      // The previous period is whole only if the demo history reaches back that far.
      hasPrev: from - len >= db.start0,
    };
  }
  const inW = (t, w) => t >= w.from && t < w.to;
  const inPrev = (t, w) => !w.all && w.hasPrev && t >= w.prevFrom && t < w.prevTo;

  /** Count/sum over the period and the one before it. */
  function measure(rows, at, w, val = () => 1) {
    let cur = 0, prev = 0;
    for (const r of rows) {
      const t = at(r);
      if (t == null) continue;
      if (inW(t, w)) cur += val(r);
      else if (inPrev(t, w)) prev += val(r);
    }
    return { cur, prev: w.all || !w.hasPrev ? null : prev };
  }

  function chips() {
    return `<div class="chips period" role="group" aria-label="المدى">${PERIODS.map(p =>
      `<button class="chip${p.key === current ? ' on' : ''}" data-period="${p.key}" aria-pressed="${p.key === current}">${h(p.label)}</button>`).join('')}</div>`;
  }
  function wire(node, onChange) {
    node.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => {
      current = b.dataset.period;
      try { localStorage.setItem(KEY, current); } catch { /* kept for this visit only */ }
      node.querySelectorAll('[data-period]').forEach(x => {
        x.classList.toggle('on', x.dataset.period === current);
        x.setAttribute('aria-pressed', x.dataset.period === current);
      });
      onChange();
    }));
  }

  function rangeLine(w, db) {
    if (w.all) return `كل التشغيل التجريبي: ${bidi(db.history)} يوماً، من ${h(day(db.start0))} إلى الآن.`;
    const cmp = w.hasPrev ? ` · المقارنة بـ${h(w.prevLabel)}` : '';
    return `${w.days === 1 ? 'اليوم حتى الآن' : `من ${h(day(w.from))} إلى الآن`}${cmp}.`;
  }

  /** "أكثر بـ12 · 8%" with its arrow; `good` says which way is better. */
  function delta(cur, prev, { good = 'up', fmt = n } = {}) {
    if (prev == null) return '';
    const d = cur - prev;
    if (!d) return '<span class="delta flat">مثل الفترة السابقة</span>';
    const up = d > 0;
    const better = good === 'none' ? 'flat' : (up === (good === 'up') ? 'good' : 'bad');
    const rel = prev ? ` · ${bidi(Math.round(Math.abs(d) / prev * 100) + '%')}` : '';
    return `<span class="delta ${better}">${XD.icon(up ? 'up' : 'down', 14)}${up ? 'أكثر' : 'أقل'} بـ${fmt(Math.abs(d))}${rel}</span>`;
  }

  /** Day rows for a chart: at least `min` days, the ones before the period dimmed. */
  function days(db, w, min = 14) {
    const span = Math.max(w.all ? db.history : w.days, min);
    const out = [];
    for (let i = span - 1; i >= 0; i--) {
      const d0 = db.today0 - i * DAY;
      if (d0 < db.start0) continue;
      out.push({ d0, dim: !w.all && d0 < w.from });
    }
    return out;
  }

  XD.period = { PERIODS, windowOf, inW, inPrev, measure, chips, wire, rangeLine, delta, days, get key() { return current; } };
})();
