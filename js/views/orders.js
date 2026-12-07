// الطلبات: every service order, searchable, with the states that need someone on top.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, L = XD.L;
  const { h, hb, bidi, n, money } = F;

  const NOW = [
    ['pending', 'تنتظر تأكيد المزود', o => o.status === 'pending', 'hourglass', 'warn'],
    ['needsAction', 'تنتظر العميل', o => o.status === 'needsAction', 'resched', 'bad'],
    ['refundPending', 'استرداد لم يُرسل', o => o.payment === 'refundPending', 'receipt', 'bad'],
    ['confirmed', 'مؤكدة قادمة', o => o.status === 'confirmed', 'ok', ''],
    ['live', 'في الطريق أو جارية', o => o.status === 'onTheWay' || o.status === 'inProgress', 'nav', ''],
    ['extra', 'إضافي ينتظر العميل', o => o.extras.some(e => e.state === 'pending'), 'field', 'warn'],
  ];

  XD.views.add('orders', {
    title: 'الطلبات', icon: 'orders', group: 'التشغيل',
    count: db => db.orders.filter(o => o.status === 'pending' || o.status === 'needsAction' || o.payment === 'refundPending').length,
    render(ctx, arg) {
      const db = ctx.db, w = P.windowOf(db);
      const preset = NOW.find(x => x[0] === arg);
      const rows = preset ? db.orders.filter(preset[2]) : db.orders.filter(o => P.inW(o.createdAt, w));

      const tiles = U.tiles(NOW.map(([key, label, test, icon, tone]) => {
        const c = db.orders.filter(test).length;
        return { label, icon, value: n(c), tone: c ? tone : '', go: 'orders/' + key };
      }), 'g3');

      const cats = Object.values(db.cat).map(c => [c.id, c.ar]);
      const table = U.table({
        rows, id: 'orders-table', pageSize: 30, sortBy: 'created', csv: { name: 'xx-orders' }, onRow: o => XD.open.order(o.id),
        search: { placeholder: 'رقم الطلب، العميل، الخدمة، المزود، الحي', text: o => `${o.number} ${db.customerBy[o.customerId].name} ${db.svc[o.serviceId].ar} ${db.providerName(o.providerId)} ${o.address.district} ${o.code || ''}` },
        filters: [
          { key: 'status', label: 'الحالة', options: Object.entries(L.orderStatus).map(([k, v]) => [k, v.ar]), test: (o, v) => o.status === v },
          { key: 'payment', label: 'الدفع', options: Object.entries(L.payment).map(([k, v]) => [k, v.ar]), test: (o, v) => o.payment === v },
          { key: 'cat', label: 'القسم', options: cats, test: (o, v) => o.categoryId === v },
          { key: 'city', label: 'المدينة', options: db.CITIES.map(c => [c.ar, c.ar]), test: (o, v) => o.address.city === v },
          { key: 'method', label: 'طريقة الدفع', options: Object.entries(L.method).map(([k, v]) => [k, v.ar]), test: (o, v) => o.method === v },
          { key: 'kind', label: 'النوع', options: [['code', 'بكود خصم'], ['package', 'من باقة'], ['quote', 'من عرض سعر'], ['late', 'وصل متأخراً'], ['review', 'له تقييم'], ['touched', 'غيّرته اللوحة']], test: (o, v) => (v === 'code' ? !!o.code : v === 'package' ? !!o.packageId : v === 'quote' ? !!o.quoteId : v === 'late' ? o.delay > 5 : v === 'review' ? !!o.review : !!o.touched) },
        ],
        cols: [
          { key: 'number', label: 'الطلب', cell: o => `<b>${hb(o.number)}</b>`, sort: o => o.number, csv: o => o.number },
          { key: 'created', label: 'أُنشئ', cell: o => `<span class="small">${F.when(o.createdAt, db.now)}</span>`, sort: o => o.createdAt, csv: o => new Date(o.createdAt).toISOString().slice(0, 16).replace('T', ' ') },
          { key: 'service', label: 'الخدمة', cell: o => `<div class="who">${U.thumb(db.svc[o.serviceId].photo)}<div><b>${h(db.svc[o.serviceId].ar)}</b><span>${h(db.providerName(o.providerId))}</span></div></div>`, sort: o => db.svc[o.serviceId].ar, csv: o => db.svc[o.serviceId].ar },
          { key: 'provider', label: 'المزود', cls: 'hide', cell: () => '', csv: o => db.providerName(o.providerId) },
          { key: 'customer', label: 'العميل', cell: o => `${h(db.customerBy[o.customerId].name)}<div class="sub muted small">حي ${h(o.address.district)}، ${h(o.address.city)}</div>`, sort: o => db.customerBy[o.customerId].name, csv: o => db.customerBy[o.customerId].name },
          { key: 'slot', label: 'الموعد', cell: o => `<span class="small">${F.when(o.slot.start, db.now)}</span>`, sort: o => o.slot.start, csv: o => new Date(o.slot.start).toISOString().slice(0, 16).replace('T', ' ') },
          { key: 'status', label: 'الحالة', cell: o => U.status(L.orderStatus, o.status), sort: o => o.status, csv: o => L.orderStatus[o.status].ar },
          { key: 'payment', label: 'الدفع', cell: o => `${o.payment !== 'paid' ? U.status(L.payment, o.payment) : `<span class="small muted">${h(L.method[o.method].ar)}</span>`}`, sort: o => o.payment, csv: o => `${L.method[o.method].ar} / ${L.payment[o.payment].ar}` },
          { key: 'total', label: 'المبلغ', num: true, cell: o => money(o.total), sort: o => o.total, csv: o => (o.total / 100).toFixed(2) },
          { key: 'district', label: 'الحي', cls: 'hide', cell: () => '', csv: o => o.address.district },
          { key: 'city', label: 'المدينة', cls: 'hide', cell: () => '', csv: o => o.address.city },
          { key: 'worker', label: 'العامل', cls: 'hide', cell: () => '', csv: o => (o.workerId ? db.workerBy[o.workerId].name : '') },
          { key: 'code', label: 'الكود', cls: 'hide', cell: () => '', csv: o => o.code || '' },
          { key: 'stars', label: 'التقييم', cls: 'hide', cell: () => '', csv: o => (o.review ? o.review.stars : '') },
        ],
      });

      const html = `
        ${U.phead(db, 'الطلبات', 'كل طلب خدمة من تطبيق العميل. اضغط أي صف لتفاصيله كاملة وإجراءاته.')}
        ${U.source('الحالات وكلماتها من تطبيق العميل (OrderStatus، BR-C09)، والدفع من PaymentState. الجدول يتبع المدى بتاريخ الإنشاء، إلا حين تفتح إحدى الخانات أدناه: تعرض الحالة الآن أياً كان تاريخها.')}
        ${U.section('الآن', tiles)}
        ${preset ? U.callout(`تعرض <b>${h(preset[1])}</b>: ${F.count(rows.length, F.W.order)} أياً كان تاريخها. ${U.link('اعرض كل طلبات المدى ←', 'orders')}`, 'info', 'filter') : ''}
        <div class="section" id="t"></div>`;
      return U.mount(html, ctx, node => node.querySelector('#t').append(table));
    },
  });
})();
