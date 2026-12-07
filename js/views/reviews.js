// التقييمات: what customers said, star by star and tag by tag, and what to hide.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, L = XD.L;
  const { h, hb, bidi, n, pct } = F;

  XD.views.add('reviews', {
    title: 'التقييمات', icon: 'star', group: 'العملاء',
    count: db => db.orders.filter(o => o.review && !o.review.hidden && o.review.stars <= 2 && db.now - o.review.at < 2 * F.DAY).length,
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db);
      const all = db.orders.filter(o => o.review && P.inW(o.review.at, w));
      const shown = all.filter(o => !o.review.hidden);
      const prev = w.all || !w.hasPrev ? [] : db.orders.filter(o => o.review && !o.review.hidden && P.inPrev(o.review.at, w));
      const avg = (a, k = 'stars') => (a.length ? a.reduce((s, o) => s + o.review[k], 0) / a.length : null);
      const completed = db.orders.filter(o => o.status === 'completed' && o.plan.finishedAt && P.inW(o.plan.finishedAt, w)).length;
      const dist = [5, 4, 3, 2, 1].map(s => [`${s} نجوم`, shown.filter(o => o.review.stars === s).length]);
      const tags = {};
      for (const o of shown) for (const t of o.review.tags) tags[t] = (tags[t] || 0) + 1;
      const tagItems = Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([t, v]) => ({ label: L.reviewTag[t].ar, value: v, cls: L.reviewTag[t].good ? 'st-good' : 'st-bad', icon: XD.icon(L.reviewTag[t].good ? 'up' : 'down', 13) + ' ' }));
      const byProv = {};
      for (const o of shown) { const x = (byProv[o.providerId] = byProv[o.providerId] || { s: 0, n: 0, low: 0 }); x.s += o.review.stars; x.n++; if (o.review.stars <= 2) x.low++; }

      const tiles = U.tiles([
        { label: 'تقييم المزودين', icon: 'star', value: U.stars(avg(shown)), delta: U.dPts(avg(shown), prev.length ? avg(prev) : null, 'up', 1, 2) },
        { label: 'تقييم الخدمات', icon: 'sparkles', value: U.stars(avg(shown, 'serviceStars')), tip: 'BR-C11: العميل يقيّم المزود والخدمة كلاً على حدة.' },
        { label: 'التقييمات', icon: 'chat', value: n(shown.length), sub: `${pct(all.length, completed)} من الزيارات المكتملة قُيّمت`, delta: P.delta(shown.length, prev.length ? prev.length : null) },
        { label: 'نجمتان أو أقل', icon: 'down', value: n(shown.filter(o => o.review.stars <= 2).length), tone: 'warn' },
        { label: 'مع تعليق مكتوب', icon: 'pencil', value: pct(shown.filter(o => o.review.comment).length, shown.length) },
        { label: 'مخفية من اللوحة', icon: 'eyeOff', value: n(all.length - shown.length) },
      ], 'g3');

      const table = U.table({
        rows: all, pageSize: 20, sortBy: 'at', csv: { name: 'xx-reviews' }, onRow: o => XD.open.order(o.id),
        search: { placeholder: 'التعليق، المزود، الخدمة، العميل', text: o => `${o.review.comment} ${db.providerName(o.providerId)} ${db.svc[o.serviceId].ar} ${db.customerBy[o.customerId].name}` },
        filters: [
          { key: 's', label: 'النجوم', options: [5, 4, 3, 2, 1].map(s => [String(s), `${s} نجوم`]), test: (o, v) => o.review.stars === +v },
          { key: 'p', label: 'المزود', options: Object.keys(byProv).map(id => [id, db.providerName(id)]), test: (o, v) => o.providerId === v },
          { key: 'c', label: 'التعليق', options: [['yes', 'معه تعليق'], ['hidden', 'مخفي']], test: (o, v) => (v === 'yes' ? !!o.review.comment : o.review.hidden) },
        ],
        cols: [
          { key: 'at', label: 'متى', cell: o => `<span class="small">${F.when(o.review.at, db.now)}</span>`, sort: o => o.review.at, csv: o => new Date(o.review.at).toISOString() },
          { key: 'stars', label: 'المزود / الخدمة', cell: o => `${U.stars(o.review.stars)} <span class="muted">/</span> ${U.stars(o.review.serviceStars)}`, sort: o => o.review.stars, csv: o => `${o.review.stars}/${o.review.serviceStars}` },
          { key: 'who', label: 'عن', cell: o => `<b>${h(db.providerName(o.providerId))}</b><div class="sub muted small">${h(db.svc[o.serviceId].ar)} · ${hb(o.number)}</div>`, sort: o => db.providerName(o.providerId), csv: o => db.providerName(o.providerId) },
          { key: 'tags', label: 'الوسوم', cell: o => `<div class="pill-list">${o.review.tags.map(t => `<span>${h(L.reviewTag[t].ar)}</span>`).join('')}</div>`, csv: o => o.review.tags.map(t => L.reviewTag[t].ar).join('، ') },
          { key: 'c', label: 'التعليق', cell: o => (o.review.comment ? `«${h(o.review.comment)}»` : '<span class="muted">—</span>') + (o.review.hidden ? ' ' + U.badge('مخفي', 'neutral', 'eyeOff') : ''), csv: o => o.review.comment },
          { key: 'x', label: '', cell: o => `<button class="btn ghost sm" data-hide="${o.id}">${XD.icon(o.review.hidden ? 'eye' : 'eyeOff', 15)}${o.review.hidden ? 'أظهر' : 'أخفِ'}</button>` },
        ],
      });
      table.addEventListener('click', e => {
        const b = e.target.closest('[data-hide]');
        if (!b) return;
        const o = db.orderBy[b.dataset.hide];
        XD.act.hideReview(db, o.id, !o.review.hidden);
        U.toast(o.review.hidden ? 'أخفينا التقييم' : 'أظهرنا التقييم');
        ctx.rerender();
      });

      const html = `
        ${U.phead(db, 'التقييمات', 'ما قاله العملاء بعد كل زيارة مكتملة: نجوم المزود ونجوم الخدمة والوسوم والتعليق.')}
        ${U.source('شاشة «قيّم الطلب» في تطبيق العميل (BR-C11): لا تقييم قبل اكتمال الزيارة، والمزود والخدمة كلٌّ بنجومه، والوسوم من ReviewTag. إخفاء التقييم يُبعده عن المتوسطات هنا وعن صفحة المزود في التطبيق حين يُربط الخادم.')}
        ${tiles}
        <div class="grid g3 section">
          ${U.viz({ title: 'توزيع النجوم', chart: Ch.dist(dist.slice().reverse(), { color: 's4' }), table: { cols: ['النجوم', 'التقييمات'], rows: dist.map(([a, b]) => [a, n(b)]) } })}
          ${U.card(Ch.bars(tagItems), { title: 'الوسوم', sub: 'ما يمدحه العملاء وما يشكونه.' })}
          ${U.card(Ch.bars(Object.entries(byProv).filter(([, x]) => x.n >= 3).sort((a, b) => a[1].s / a[1].n - b[1].s / b[1].n).map(([id, x]) => ({ label: db.providerName(id), value: x.s / x.n, sub: `${bidi(n(x.n))} تقييماً`, go: '@provider:' + id })), { fmt: v => bidi(F.n1(v)), showPct: false, limit: 8, color: 's5' }), { title: 'الأقل تقييماً أولاً', sub: 'المزودون بثلاثة تقييمات فأكثر في المدى.' })}
        </div>
        ${U.section('كل التقييمات', '<div id="t"></div>')}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
