// المتجر: the products the app sells, their stock, and store orders from placed to delivered.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, L = XD.L;
  const { h, hb, bidi, n, money, pct } = F;

  XD.views.add('store', {
    title: 'المتجر', icon: 'store', group: 'الكتالوج والمال',
    count: db => db.storeOrders.filter(s => s.status === 'returnRequested').length + db.real.catalog.products.filter(p => p.stock === 0).length,
    render(ctx) {
      const db = ctx.db, C = db.real.catalog, w = P.windowOf(db), S = C.store;
      const so = db.storeOrders.filter(s => P.inW(s.at, w));
      const prevN = w.all || !w.hasPrev ? null : db.storeOrders.filter(s => P.inPrev(s.at, w)).length;
      const live = so.filter(s => s.status !== 'cancelled');
      const sold = {};
      for (const s of live) for (const l of s.lines) { const x = (sold[l.productId] = sold[l.productId] || { q: 0, v: 0 }); x.q += l.qty; x.v += l.qty * l.unit; }
      const delivered = db.storeOrders.filter(s => s.deliveredAt && P.inW(s.deliveredAt, w));
      const late = delivered.filter(s => { const [, mx] = S.deliveryDays[s.city] || [2, 4]; return F.dayStart(s.deliveredAt) - F.dayStart(s.at) > mx * F.DAY; });
      const status = {};
      for (const s of so) status[s.status] = (status[s.status] || 0) + 1;
      const tone = { placed: 'st-warn', shipped: 'st-info', delivered: 'st-good', cancelled: 'st-neutral', returnRequested: 'st-bad', returned: 's6' };

      const products = U.table({
        rows: C.products, pageSize: 20, sortBy: 'stock', sortDir: 1, csv: { name: 'xx-products' },
        cols: [
          { key: 'n', label: 'المنتج', cell: p => `<b>${h(p.ar)}</b><div class="sub muted small">${h(p.brand)} · ${h(p.unit)}</div>`, sort: p => p.ar, csv: p => p.ar },
          { key: 'c', label: 'الفئة', cell: p => h(C.productCategories.find(c => c.id === p.cat).ar), csv: p => p.cat },
          { key: 'p', label: 'السعر', num: true, cell: p => `${p.original > p.price ? `<span class="strike">${money(p.original)}</span>` : ''}${money(p.price)}`, sort: p => p.price, csv: p => p.price / 100 },
          { key: 'stock', label: 'المخزون', num: true, cell: p => (p.stock === 0 ? U.badge('نفد', 'bad', 'ban') : p.stock <= 5 ? U.badge(`${p.stock} فقط`, 'warn') : n(p.stock)), sort: p => p.stock, csv: p => p.stock },
          { key: 'r', label: 'الإرجاع', cell: p => `<span class="small">${p.returnDays ? `خلال ${F.count(p.returnDays, F.W.day)}` : 'لا يُرجع (إلا التالف أو الخطأ)'}</span>`, sort: p => p.returnDays, csv: p => p.returnDays },
          { key: 'q', label: 'بيع في المدى', num: true, cell: p => n((sold[p.id] || { q: 0 }).q), sort: p => (sold[p.id] || { q: 0 }).q, csv: p => (sold[p.id] || { q: 0 }).q },
          { key: 'v', label: 'قيمته', num: true, cell: p => money((sold[p.id] || { v: 0 }).v), sort: p => (sold[p.id] || { v: 0 }).v, csv: p => (sold[p.id] || { v: 0 }).v / 100 },
        ],
      });

      const orders = U.table({
        rows: db.storeOrders.filter(s => P.inW(s.at, w) || ['placed', 'shipped', 'returnRequested'].includes(s.status)), pageSize: 15, sortBy: 'at', csv: { name: 'xx-store-orders' },
        onRow: s => XD.open.customer(s.customerId),
        search: { placeholder: 'رقم الطلب، العميل، المنتج', text: s => `${s.number} ${db.customerBy[s.customerId].name} ${s.lines.map(l => l.name).join(' ')}` },
        filters: [
          { key: 's', label: 'الحالة', options: Object.entries(L.storeStatus).map(([k, v]) => [k, v.ar]), test: (s, v) => s.status === v },
          { key: 'c', label: 'المدينة', options: db.CITIES.map(c => [c.ar, c.ar]), test: (s, v) => s.city === v },
        ],
        cols: [
          { key: 'num', label: 'الطلب', cell: s => `<b>${hb(s.number)}</b>`, csv: s => s.number },
          { key: 'at', label: 'أُنشئ', cell: s => `<span class="small">${F.when(s.at, db.now)}</span>`, sort: s => s.at, csv: s => new Date(s.at).toISOString() },
          { key: 'l', label: 'المنتجات', cell: s => `<span class="small">${s.lines.map(l => `${h(l.name)}${l.qty > 1 ? ' × ' + bidi(l.qty) : ''}`).join('، ')}</span>`, csv: s => s.lines.map(l => `${l.name} x${l.qty}`).join('; ') },
          { key: 'c', label: 'العميل', cell: s => `${h(db.customerBy[s.customerId].name)}<div class="sub muted small">${h(s.city)}</div>`, csv: s => db.customerBy[s.customerId].name },
          { key: 't', label: 'المبلغ', num: true, cell: s => `${money(s.total)}${s.deliveryFee ? '' : '<div class="sub muted small">توصيل مجاني</div>'}`, sort: s => s.total, csv: s => s.total / 100 },
          { key: 's', label: 'الحالة', cell: s => U.status(L.storeStatus, s.status) + (s.returnReason ? `<div class="sub muted small">${h(L.returnReason[s.returnReason])}</div>` : ''), sort: s => s.status, csv: s => L.storeStatus[s.status].ar },
          { key: 'x', label: '', cell: s => { const next = { placed: 'خرج للتوصيل', shipped: 'وصل', returnRequested: 'استُلم المرتجع' }[s.status]; return next ? `<button class="btn secondary sm" data-adv="${s.id}">${h(next)}</button>` : ''; } },
        ],
      });
      orders.addEventListener('click', e => {
        const b = e.target.closest('[data-adv]');
        if (!b) return;
        XD.act.storeAdvance(db, b.dataset.adv);
        U.toast('حدّثنا الطلب');
        ctx.rerender();
      });

      const html = `
        ${U.phead(db, 'المتجر', 'منتجات العناية التي يبيعها التطبيق، ومخزونها، وطلباتها حتى الباب.')}
        ${U.source(`المنتجات والأسعار والمخزون ومدد الإرجاع من تطبيق العميل ${U.real()}، والشروط من StoreConfig: التوصيل ${money(S.deliveryFee)} ومجاني من ${money(S.freeFrom)}، و${bidi(S.maxEach)} قطع كحد للمنتج. الطلبات تجريبية. المخزون الحي وشركة التوصيل والمرتجعات من اعتماديات الخادم.`)}
        ${U.tiles([
          { label: 'طلبات المتجر', icon: 'store', value: n(so.length), delta: P.delta(so.length, prevN) },
          { label: 'المبيعات', icon: 'money', value: money(live.reduce((s, x) => s + x.total, 0), { short: true }), sub: `متوسط ${money(live.length ? live.reduce((s, x) => s + x.total, 0) / live.length : 0)}` },
          { label: 'توصيل مجاني', icon: 'truck', value: pct(live.filter(s => !s.deliveryFee).length, live.length), sub: `فوق ${money(S.freeFrom)}` },
          { label: 'وصل متأخراً', icon: 'clock', value: pct(late.length, delivered.length), sub: 'بعد أقصى مدة لمدينته' },
          { label: 'طلبات إرجاع الآن', icon: 'returned', value: n(db.storeOrders.filter(s => s.status === 'returnRequested').length), tone: 'warn' },
          { label: 'نفد أو قارب', icon: 'boxes', value: n(C.products.filter(p => p.stock <= 5).length), sub: `من ${n(C.products.length)} منتجات`, tone: C.products.some(p => p.stock === 0) ? 'bad' : '' },
        ], 'g3')}
        <div class="grid g2 section">
          ${U.card(Ch.split(Object.entries(L.storeStatus).map(([k, v]) => ({ label: v.ar, value: status[k] || 0, cls: tone[k] }))), { title: 'حالات طلبات المدى' })}
          ${U.card(Ch.bars(Object.entries(sold).sort((a, b) => b[1].v - a[1].v).map(([id, x]) => ({ label: C.products.find(p => p.id === id).ar, value: x.v, sub: `${bidi(x.q)} قطعة` })), { fmt: v => money(v, { short: true }), color: 's2', limit: 8 }), { title: 'الأكثر مبيعاً', sub: 'بالقيمة.' })}
        </div>
        ${U.section('المنتجات', '<div id="tp"></div>', 'الأقل مخزوناً أولاً.')}
        ${U.section('طلبات المتجر', '<div id="to"></div>', 'طلبات المدى، وكل ما لم يكتمل أياً كان تاريخه. الزر ينقل الطلب خطوته التالية.')}`;
      return U.mount(html, ctx, node => { node.querySelector('#tp').replaceWith(products); node.querySelector('#to').replaceWith(orders); });
    },
  });
})();
