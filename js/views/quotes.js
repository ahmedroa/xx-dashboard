// عروض الأسعار: requests the customer describes, the providers' offers, and what became an order.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, L = XD.L;
  const { h, hb, bidi, n, pct, money, dur } = F;

  function quote(db, id) {
    const q = db.quotes.find(x => x.id === id);
    const c = db.customerBy[q.customerId];
    U.drawer(`
      <div class="d-head"><div><h2>${hb(q.number)} ${U.status(L.quoteStage, q.stage)}</h2><p class="sub">${h(db.cat[q.categoryId].ar)} · ${h(db.svc[q.serviceId].ar)} · ${F.when(q.createdAt, db.now)}</p></div></div>
      ${U.card(`<p>«${h(q.description)}»</p>${U.readout([
        ['العميل', `<a class="row-link" href="javascript:void 0" data-go="@customer:${c.id}">${h(c.name)}</a>`], ['المكان', `حي ${h(q.district)}، ${h(q.city)}`],
        ['الميزانية', q.budget ? money(q.budget) : 'لم يحددها'], ['اليوم المفضل', q.preferredDay ? F.day(q.preferredDay) : 'أي يوم'],
        q.orderId && ['الطلب', `<a class="row-link" href="javascript:void 0" data-go="@order:${q.orderId}">${hb(db.orderBy[q.orderId].number)}</a>`],
      ])}`, { title: 'الطلب' })}
      ${U.card(q.offers.length ? q.offers.map(o => `<div class="list-row"><div class="grow"><b>${h(db.providerName(o.providerId))} ${o.accepted ? U.badge('قبله العميل', 'good', 'check') : ''}</b><span>${o.warrantyDays ? `ضمان ${F.count(o.warrantyDays, F.W.day)}` : 'بلا ضمان'} · أقرب موعد ${F.day(o.earliest)} · وصل ${F.when(o.at, db.now)} · صالح حتى ${F.when(o.validUntil, db.now)}</span></div><span class="num"><b>${money(o.price)}</b></span></div>`).join('') : U.empty('لم يصل أي عرض.'), { title: 'العروض', sub: 'كل عرض صالح 48 ساعة. الأرخص يغطي أقل (quoteScopes).' })}`);
  }

  XD.views.add('quotes', {
    title: 'عروض الأسعار', icon: 'quote', group: 'التشغيل',
    count: db => db.quotes.filter(q => q.stage === 'waiting').length,
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db);
      const qs = db.quotes.filter(q => P.inW(q.createdAt, w));
      const prevQs = w.all || !w.hasPrev ? null : db.quotes.filter(q => P.inPrev(q.createdAt, w)).length;
      const withOffers = qs.filter(q => q.offers.length);
      const accepted = qs.filter(q => q.stage === 'accepted');
      const firstGap = withOffers.map(q => Math.min(...q.offers.map(o => o.at)) - q.createdAt).sort((a, b) => a - b);
      const median = firstGap.length ? firstGap[Math.floor(firstGap.length / 2)] : null;
      const offersN = qs.reduce((s, q) => s + q.offers.length, 0);
      const stage = {};
      for (const q of qs) stage[q.stage] = (stage[q.stage] || 0) + 1;
      const tones = { waiting: 'st-warn', offers: 'st-info', noOffers: 'st-neutral', accepted: 'st-good', cancelled: 'st-bad' };
      const byCat = {};
      for (const q of qs) { const x = (byCat[q.categoryId] = byCat[q.categoryId] || { n: 0, acc: 0, none: 0 }); x.n++; if (q.stage === 'accepted') x.acc++; if (!q.offers.length) x.none++; }

      const tiles = U.tiles([
        { label: 'طلبات عرض سعر', icon: 'quote', value: n(qs.length), delta: P.delta(qs.length, prevQs) },
        { label: 'وصلها عرض واحد على الأقل', icon: 'send', value: pct(withOffers.length, qs.length) },
        { label: 'عروض لكل طلب', icon: 'layers', value: bidi(F.n1(qs.length ? offersN / qs.length : 0)) },
        { label: 'أول عرض بعد', icon: 'clock', value: median != null ? `<span style="font-size:18px">${dur(median)}</span>` : F.dash, sub: 'الوسيط' },
        { label: 'انتهت بطلب', icon: 'check', value: pct(accepted.length, qs.length), sub: `قيمتها ${money(accepted.reduce((s, q) => s + (q.orderId ? db.orderBy[q.orderId].total : 0), 0), { short: true })}` },
        { label: 'تنتظر العروض الآن', icon: 'hourglass', value: n(db.quotes.filter(q => q.stage === 'waiting').length), tone: 'warn' },
      ], 'g3');

      const table = U.table({
        rows: qs, pageSize: 20, sortBy: 'at', csv: { name: 'xx-quotes' }, onRow: q => quote(db, q.id),
        search: { placeholder: 'الرقم، الوصف، العميل، الحي', text: q => `${q.number} ${q.description} ${db.customerBy[q.customerId].name} ${q.district}` },
        filters: [
          { key: 'st', label: 'المرحلة', options: Object.entries(L.quoteStage).map(([k, v]) => [k, v.ar]), test: (q, v) => q.stage === v },
          { key: 'cat', label: 'القسم', options: Object.keys(byCat).map(k => [k, db.cat[k].ar]), test: (q, v) => q.categoryId === v },
        ],
        cols: [
          { key: 'num', label: 'الطلب', cell: q => `<b>${hb(q.number)}</b>`, csv: q => q.number },
          { key: 'at', label: 'أُرسل', cell: q => `<span class="small">${F.when(q.createdAt, db.now)}</span>`, sort: q => q.createdAt, csv: q => new Date(q.createdAt).toISOString() },
          { key: 'd', label: 'الوصف', cell: q => `${h(F.trim(q.description, 50))}<div class="sub muted small">${h(db.cat[q.categoryId].ar)} · حي ${h(q.district)}، ${h(q.city)}</div>`, csv: q => q.description },
          { key: 'b', label: 'الميزانية', num: true, cell: q => (q.budget ? money(q.budget) : '<span class="muted">—</span>'), sort: q => q.budget || 0, csv: q => (q.budget ? q.budget / 100 : '') },
          { key: 'o', label: 'العروض', num: true, cell: q => n(q.offers.length), sort: q => q.offers.length, csv: q => q.offers.length },
          { key: 'low', label: 'أقل عرض', num: true, cell: q => (q.offers.length ? money(Math.min(...q.offers.map(o => o.price))) : '—'), sort: q => (q.offers.length ? Math.min(...q.offers.map(o => o.price)) : 0), csv: q => (q.offers.length ? Math.min(...q.offers.map(o => o.price)) / 100 : '') },
          { key: 'st', label: 'المرحلة', cell: q => U.status(L.quoteStage, q.stage), sort: q => q.stage, csv: q => L.quoteStage[q.stage].ar },
        ],
      });

      const html = `
        ${U.phead(db, 'عروض الأسعار', 'العميل يصف ما يحتاجه، والمزودون يرسلون أسعارهم، وأقبل العرض يصير طلباً.')}
        ${U.source('مراحل الطلب من تطبيق العميل (QuoteStage، PRD 7.28). العرض صالح 48 ساعة، والأرخص يغطي أقل: بلا ضمان أو بموعد أبعد (lib/data/work.dart). استقبال العروض من المزودين يحتاج لوحة المزود والخادم.')}
        ${tiles}
        <div class="grid g2 section">
          ${U.card(Ch.split(Object.entries(L.quoteStage).map(([k, v]) => ({ label: v.ar, value: stage[k] || 0, cls: tones[k] }))), { title: 'أين انتهت طلبات المدى' })}
          ${U.card(Ch.bars(Object.entries(byCat).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => ({ label: db.cat[k].ar, value: x.n, sub: `${pct(x.acc, x.n)} انتهت بطلب · ${pct(x.none, x.n)} بلا عرض` })), { color: 's3' }), { title: 'حسب القسم', sub: 'قسم بلا عروض كثيرة = يحتاج مزودين أكثر.' })}
        </div>
        ${U.section('كل الطلبات', '<div id="t"></div>')}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
