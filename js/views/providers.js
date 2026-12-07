// المزودون: the providers the catalogue lists, their terms from the app, and their demo results.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts;
  const { h, hb, bidi, n, money, pct } = F;

  XD.views.add('providers', {
    title: 'المزودون', icon: 'provider', group: 'الكتالوج والمال',
    render(ctx) {
      const db = ctx.db, C = db.real.catalog, w = P.windowOf(db);
      const st = {};
      for (const o of db.orders) {
        if (!P.inW(o.createdAt, w)) continue;
        const x = (st[o.providerId] = st[o.providerId] || { orders: 0, sales: 0, done: 0, closed: 0, stars: 0, rated: 0, provCancel: 0 });
        x.orders++; x.sales += o.total;
        if (o.status === 'completed' || o.status === 'cancelled') { x.closed++; if (o.status === 'completed') x.done++; }
        if (o.cancel && (o.cancel.by === 'provider' && o.cancel.reason !== 'noShow' || o.cancel.reason === 'providerNoShow')) x.provCancel++;
        if (o.review && !o.review.hidden) { x.stars += o.review.stars; x.rated++; }
      }
      const blank = { orders: 0, sales: 0, done: 0, closed: 0, stars: 0, rated: 0, provCancel: 0 };
      const rows = C.providers.map(p => ({ p, offs: C.offerings.filter(o => o.provider === p.id), s: st[p.id] || blank, team: (db.teams[p.id] || []).length }));
      const confirmMed = (() => {
        const by = {};
        for (const o of db.orders) { if (!P.inW(o.createdAt, w)) continue; const e = o.events.find(x => x.kind === 'status' && x.status === 'confirmed'); if (e) (by[o.providerId] = by[o.providerId] || []).push(e.at - o.createdAt); }
        const out = {};
        for (const [k, a] of Object.entries(by)) { a.sort((x, y) => x - y); out[k] = a[Math.floor(a.length / 2)]; }
        return out;
      })();

      const cityCover = C.providers.filter(p => !p.cities.length).length;
      const tiles = U.tiles([
        { label: 'المزودون في الكتالوج', icon: 'provider', value: n(C.providers.length), sub: `${n(C.providers.filter(p => p.logo).length)} بشعار` },
        { label: 'يغطون كل المدن', icon: 'map', value: n(cityCover), sub: `و${n(C.providers.length - cityCover)} في مدن محددة` },
        { label: 'بحد أدنى للطلب', icon: 'receipt', value: n(C.providers.filter(p => p.minOrder).length), sub: 'يظهر تنبيه في السلة دونه' },
        { label: 'برسوم وصول', icon: 'truck', value: n(C.providers.filter(p => p.travelFee).length) },
        { label: 'برسوم إلغاء متأخر', icon: 'hourglass', value: n(C.providers.filter(p => p.lateCancelFee).length), sub: 'داخل نافذة تغيير الموعد' },
        { label: 'تطبيق العامل', icon: 'worker', value: h(db.workerAppName), sub: 'المنشأة التجريبية في تطبيق العامل', go: '@provider:' + db.WORKER_APP },
      ], 'g3');

      const table = U.table({
        rows, pageSize: 30, sortBy: 'orders', csv: { name: 'xx-providers' }, onRow: r => XD.open.provider(r.p.id),
        search: { placeholder: 'اسم المزود', text: r => `${r.p.ar} ${r.p.en || ''}` },
        filters: [
          { key: 'cat', label: 'القسم', options: C.categories.map(c => [c.id, c.ar]), test: (r, v) => db.provCats[r.p.id] && db.provCats[r.p.id].has(v) },
          { key: 'city', label: 'المدينة', options: db.CITIES.map(c => [c.ar, c.ar]), test: (r, v) => !r.p.cities.length || r.p.cities.includes(v) },
        ],
        cols: [
          { key: 'name', label: 'المزود', cell: r => `<div class="who">${U.avatar(r.p.ar, r.p.logo)}<div><b>${h(r.p.ar)}</b><span>${[...(db.provCats[r.p.id] || [])].map(c => h(db.cat[c].ar)).join('، ')}</span></div></div>`, sort: r => r.p.ar, csv: r => r.p.ar },
          { key: 'cities', label: 'المدن', cell: r => `<span class="small">${r.p.cities.length ? h(r.p.cities.join('، ')) : 'كل المدن'}</span>`, csv: r => r.p.cities.join('، ') || 'all' },
          { key: 'offs', label: 'خدمات', num: true, cell: r => n(r.offs.length), sort: r => r.offs.length, csv: r => r.offs.length },
          { key: 'terms', label: 'الشروط', cell: r => `<span class="small">${r.p.minOrder ? 'حد أدنى ' + money(r.p.minOrder) : 'بلا حد أدنى'} · ${r.p.travelFee ? 'وصول ' + money(r.p.travelFee) : 'وصول مجاني'}</span>`, csv: r => `${r.p.minOrder / 100}|${r.p.travelFee / 100}|${r.p.lateCancelFee / 100}` },
          { key: 'rating', label: 'تقييم الكتالوج', num: true, cell: r => (r.p.rating ? U.stars(r.p.rating[0]) : '—'), sort: r => (r.p.rating ? r.p.rating[0] : 0), csv: r => (r.p.rating ? r.p.rating[0] : '') },
          { key: 'orders', label: 'طلبات المدى', num: true, cell: r => n(r.s.orders), sort: r => r.s.orders, csv: r => r.s.orders },
          { key: 'sales', label: 'المبيعات', num: true, cell: r => money(r.s.sales, { short: true }), sort: r => r.s.sales, csv: r => (r.s.sales / 100).toFixed(2) },
          { key: 'done', label: 'الإكمال', num: true, cell: r => (r.s.closed ? pct(r.s.done, r.s.closed) : '—'), sort: r => (r.s.closed ? r.s.done / r.s.closed : -1), csv: r => (r.s.closed ? (r.s.done / r.s.closed).toFixed(3) : '') },
          { key: 'pc', label: 'ألغى أو غاب', num: true, cell: r => (r.s.provCancel ? U.badge(n(r.s.provCancel), 'warn') : '<span class="muted">0</span>'), sort: r => r.s.provCancel, csv: r => r.s.provCancel },
          { key: 'conf', label: 'يؤكد خلال', num: true, cell: r => (confirmMed[r.p.id] != null ? `<span class="small">${F.dur(confirmMed[r.p.id])}</span>` : '—'), sort: r => confirmMed[r.p.id] ?? Infinity, csv: r => (confirmMed[r.p.id] != null ? Math.round(confirmMed[r.p.id] / 60000) : '') },
          { key: 'stars', label: 'تقييم العملاء', num: true, cell: r => (r.s.rated ? U.stars(r.s.stars / r.s.rated) : '—'), sort: r => (r.s.rated ? r.s.stars / r.s.rated : 0), csv: r => (r.s.rated ? (r.s.stars / r.s.rated).toFixed(2) : '') },
        ],
      });

      const html = `
        ${U.phead(db, 'المزودون', 'كل مزود في الكتالوج بشروطه من التطبيق، ونتائجه في التشغيل التجريبي.')}
        ${U.callout('<b>أسماء حقيقية لم تنضم بعد:</b> الكتالوج يستخدم أسماء جهات سعودية حقيقية مع شعاراتها لتبدو التجربة واقعية (audit §14، §16). الأسعار والتقييمات والرسوم أمثلة، وكل أرقام الأداء هنا تجريبية لا تخص الجهة. لا يُنشر التطبيق ولا هذه اللوحة بالأسماء قبل اتفاق كل مزود وموافقته.', 'warn', 'flag')}
        ${tiles}
        ${U.section('كل المزودين', '<div id="t"></div>', 'الشروط والتقييم من الكتالوج؛ الطلبات والإكمال والإلغاء وزمن التأكيد وتقييم العملاء تجريبية في المدى.')}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
