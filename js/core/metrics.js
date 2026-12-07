// The numbers more than one page shows, defined once, so the same number reads the same
// everywhere. Each definition says what it counts and by which date.
(function () {
  const XD = window.XD;
  const { DAY } = XD.f;
  const P = XD.period;

  /** A value per day of the demo history, by a date of each row. */
  function perDay(db, rows, at, val = () => 1) {
    const out = new Array(db.history).fill(0);
    for (const r of rows) {
      const t = at(r);
      if (t == null) continue;
      const i = Math.floor((t - db.start0) / DAY);
      if (i >= 0 && i < db.history) out[i] += val(r);
    }
    return out;
  }
  const dayRows = (db, w, arr, min = 14) => P.days(db, w, min).map(d => ({ d0: d.d0, dim: d.dim, value: arr[Math.floor((d.d0 - db.start0) / DAY)] || 0, label: XD.f.dayShort(d.d0) }));

  /** Money that moved in the period, by its own date. */
  function money(db, w) {
    const m = (rows, at, val) => P.measure(rows, at, w, val);
    const paidOrders = db.orders.filter(o => o.total > 0);
    const services = m(paidOrders, o => o.createdAt, o => o.total);
    const packages = m(db.packagesSold, k => k.boughtAt, k => k.price);
    const extras = m(db.orders.flatMap(o => o.extras.filter(e => e.state === 'approved')), e => e.decidedAt, e => e.price);
    const store = m(db.storeOrders.filter(s => s.status !== 'cancelled'), s => s.at, s => s.total);
    const refunds = m(db.orders.filter(o => o.cancel && o.cancel.refund > 0 && o.payment !== 'refundPending'), o => o.refundedAt || o.cancel.at, o => o.cancel.refund);
    const storeRefunds = m(db.storeOrders.filter(s => s.status === 'returned'), s => s.returnAt, s => s.lines.reduce((a, l) => a + l.qty * l.unit, 0) + (s.returnReason !== 'unwanted' ? s.deliveryFee : 0));
    const fees = m(db.orders.filter(o => o.cancel && o.cancel.fee), o => o.cancel.at, o => o.cancel.fee);
    const discounts = m(db.orders, o => o.createdAt, o => o.discount);
    const pendingRefunds = db.orders.filter(o => o.payment === 'refundPending').reduce((s, o) => s + o.cancel.refund, 0);
    const sum = (...xs) => ({ cur: xs.reduce((s, x) => s + x.cur, 0), prev: xs.some(x => x.prev == null) ? null : xs.reduce((s, x) => s + x.prev, 0) });
    const gross = sum(services, packages, extras, store);
    const allRefunds = sum(refunds, storeRefunds);
    const net = { cur: gross.cur - allRefunds.cur, prev: gross.prev == null ? null : gross.prev - allRefunds.prev };
    const vat = { cur: net.cur - Math.round(net.cur * 100 / 115), prev: net.prev == null ? null : net.prev - Math.round(net.prev * 100 / 115) };
    return { services, packages, extras, store, gross, refunds: allRefunds, serviceRefunds: refunds, storeRefunds, fees, discounts, net, vat, pendingRefunds, paidOrders: m(paidOrders, o => o.createdAt) };
  }

  /** The headline numbers of a period. */
  function kpis(db, w) {
    const m = (rows, at, val) => P.measure(rows, at, w, val);
    const orders = m(db.orders, o => o.createdAt);
    const signups = m(db.customers, c => c.createdAt);
    // Visits whose time came in the period and are closed: completed against cancelled.
    const closed = db.orders.filter(o => o.status === 'completed' || o.status === 'cancelled');
    const done = m(closed, o => o.slot.start, o => (o.status === 'completed' ? 1 : 0));
    const ended = m(closed, o => o.slot.start);
    const reviews = db.orders.filter(o => o.review && !o.review.hidden);
    const stars = m(reviews, o => o.review.at, o => o.review.stars);
    const rated = m(reviews, o => o.review.at);
    const arrived = db.jobs.filter(j => j.delay != null);
    const onTime = m(arrived, j => j.start, j => (j.delay <= 5 ? 1 : 0));
    const visits = m(arrived, j => j.start);
    const ratio = (a, b) => ({ cur: b.cur ? a.cur / b.cur : null, prev: b.prev ? a.prev / b.prev : null });
    const mo = money(db, w);
    return {
      orders, signups, money: mo,
      aov: { cur: mo.paidOrders.cur ? mo.services.cur / mo.paidOrders.cur : null, prev: mo.paidOrders.prev ? mo.services.prev / mo.paidOrders.prev : null },
      completion: ratio(done, ended), ended,
      cancelRate: { cur: ended.cur ? 1 - done.cur / ended.cur : null, prev: ended.prev ? 1 - done.prev / ended.prev : null },
      rating: ratio(stars, rated), rated,
      onTime: ratio(onTime, visits), visits,
    };
  }

  /** What needs someone now: the dashboard's to-do list, most urgent first. */
  function attention(db) {
    const now = db.now;
    const H = XD.f.H;
    const list = [];
    const add = (tone, icon, text, go, count) => { if (count) list.push({ tone, icon, text, go, count }); };
    const pendingLong = db.orders.filter(o => o.status === 'pending' && now - o.createdAt > 30 * XD.f.MIN);
    add('bad', 'hourglass', 'طلبات تنتظر تأكيد المزود أكثر من 30 دقيقة', 'orders/pending', pendingLong.length);
    add('bad', 'shield', 'بلاغ «لا أشعر بالأمان» من عامل في الأيام السبعة الأخيرة', 'field', db.jobs.filter(j => j.issue && j.issue.kind === 'unsafe' && now - j.issue.at < 7 * 24 * H).length);
    const soonUnassigned = db.orders.filter(o => ['pending', 'confirmed', 'needsAction'].includes(o.status) && !o.workerId && o.slot.start - now < 3 * H && o.slot.start > now - H);
    add('bad', 'assign', 'زيارات خلال 3 ساعات بلا عامل مسند', 'dispatch', soonUnassigned.length);
    add('warn', 'resched', 'طلبات تنتظر العميل ليختار موعداً جديداً', 'orders/needsAction', db.orders.filter(o => o.status === 'needsAction').length);
    add('bad', 'receipt', 'استردادات لم تُرسل بعد', 'orders/refundPending', db.orders.filter(o => o.payment === 'refundPending').length);
    add('warn', 'support', 'تذاكر دعم جديدة لم يُرد عليها', 'support', db.tickets.filter(t => t.status === 'new').length);
    add('warn', 'alert', 'تذاكر عاجلة مفتوحة (أثناء زيارة)', 'support', db.tickets.filter(t => t.urgent && t.status !== 'resolved').length);
    add('warn', 'field', 'أعمال إضافية تنتظر رد العميل الآن', 'field', db.orders.filter(o => o.extras.some(e => e.state === 'pending')).length);
    add('warn', 'report', 'رسائل أبلغ عنها العملاء ولم تُراجع', 'support', db.reports.filter(r => r.status === 'new').length);
    add('warn', 'wallet', 'تحويلات محفظة قيد المراجعة', 'wallet', db.withdrawals.filter(x => x.state === 'review').length);
    add('warn', 'returned', 'طلبات إرجاع من المتجر', 'store', db.storeOrders.filter(s => s.status === 'returnRequested').length);
    add('warn', 'boxes', 'منتجات نفدت من المتجر', 'store', db.real.catalog.products.filter(p => p.stock === 0).length);
    add('warn', 'boxes', 'منتجات قاربت على النفاد (5 أو أقل)', 'store', db.real.catalog.products.filter(p => p.stock > 0 && p.stock <= 5).length);
    add('info', 'pause', 'عمال أوقفوا الإسناد الآلي', 'workers', db.workers.filter(x => !x.onDuty).length);
    return list;
  }

  /** Each worker's numbers over a set of jobs. */
  function workerStats(db, jobs) {
    const by = {};
    for (const j of jobs) {
      const s = (by[j.workerId] = by[j.workerId] || { jobs: 0, done: 0, failed: 0, cancelled: 0, onTime: 0, arrived: 0, delay: 0, stars: 0, rated: 0, issues: 0, extras: 0, extrasOk: 0 });
      s.jobs++;
      if (j.status === 'completed') s.done++;
      if (j.status === 'failed') s.failed++;
      if (j.status === 'cancelled') s.cancelled++;
      if (j.delay != null) { s.arrived++; s.delay += Math.max(0, j.delay); if (j.delay <= 5) s.onTime++; }
      if (j.review) { s.stars += j.review.stars; s.rated++; }
      if (j.issue) s.issues++;
      for (const e of j.extras || []) { s.extras++; if (e.state === 'approved') s.extrasOk++; }
    }
    return by;
  }

  XD.m = { perDay, dayRows, money, kpis, attention, workerStats };
})();
