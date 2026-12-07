// العملاء: who signed up, who orders, who comes back, and each one in full.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, M = XD.m, L = XD.L;
  const { h, hb, bidi, n, pct, money, DAY } = F;

  XD.views.add('customers', {
    title: 'العملاء', icon: 'users', group: 'العملاء',
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db), k = M.kpis(db, w);
      const active = new Set(db.orders.filter(o => P.inW(o.createdAt, w)).map(o => o.customerId));
      const prevActive = w.all || !w.hasPrev ? null : new Set(db.orders.filter(o => P.inPrev(o.createdAt, w)).map(o => o.customerId)).size;
      const ordered = db.customers.filter(c => c.firstOrderAt);
      const repeat = db.customers.filter(c => c.orderIds.filter(id => db.orderBy[id].status !== 'cancelled').length > 1);
      const spend = c => c.orderIds.reduce((s, id) => { const o = db.orderBy[id]; return s + o.total - (o.cancel ? o.cancel.refund : 0); }, 0);
      const ltv = ordered.length ? ordered.reduce((s, c) => s + spend(c), 0) / ordered.length : 0;
      const sleeping = ordered.filter(c => db.now - c.lastActive > 60 * DAY);
      const invited = db.customers.filter(c => c.invitedBy);

      const tiles = U.tiles([
        { label: 'كل العملاء', icon: 'users', value: n(db.customers.length), sub: `${pct(ordered.length, db.customers.length)} طلبوا مرة على الأقل` },
        { label: 'سجّلوا في المدى', icon: 'userPlus', value: n(k.signups.cur), delta: P.delta(k.signups.cur, k.signups.prev) },
        { label: 'طلبوا في المدى', icon: 'orders', value: n(active.size), delta: P.delta(active.size, prevActive) },
        { label: 'عادوا وطلبوا مجدداً', icon: 'repeat', value: pct(repeat.length, ordered.length), sub: 'من كل من طلب' },
        { label: 'متوسط ما أنفقه العميل', icon: 'money', value: money(ltv), sub: 'حتى اليوم، بعد الاسترداد' },
        { label: 'لم يطلبوا منذ 60 يوماً', icon: 'clock', value: n(sleeping.length), sub: 'جمهور «اشتقنا لك»', go: 'push' },
        { label: 'جاؤوا بدعوة', icon: 'gift', value: n(invited.length), sub: `${money(db.real.catalog.pay.referralFriend)} لكل طرف`, go: 'wallet' },
        { label: 'يقبلون التسويق', icon: 'mail', value: pct(db.customers.filter(c => c.marketing).length, db.customers.length), sub: `الإشعارات مفعّلة عند ${pct(db.customers.filter(c => c.notifyOn).length, db.customers.length)}` },
      ], 'g4');

      // Orders per customer.
      const per = [0, 0, 0, 0, 0];
      for (const c of db.customers) per[Math.min(4, c.orderIds.length)]++;
      const perRows = [['0', per[0]], ['1', per[1]], ['2', per[2]], ['3', per[3]], ['4+', per[4]]];
      const cities = {};
      for (const c of db.customers) cities[c.city] = (cities[c.city] || 0) + 1;
      const langs = { ar: 0, en: 0 };
      for (const c of db.customers) langs[c.lang]++;

      const rows = db.customers.map(c => ({ c, orders: c.orderIds.length, spent: spend(c), bal: db.balance[c.id] || 0 }));
      const table = U.table({
        rows, pageSize: 25, sortBy: 'last', csv: { name: 'xx-customers' }, onRow: r => XD.open.customer(r.c.id),
        search: { placeholder: 'الاسم، رقم العميل، الحي، كود الدعوة', text: r => `${r.c.name} ${r.c.id} ${r.c.district} ${r.c.inviteCode}` },
        filters: [
          { key: 'city', label: 'المدينة', options: db.CITIES.map(c => [c.ar, c.ar]), test: (r, v) => r.c.city === v },
          { key: 'src', label: 'من أين جاء', options: Object.entries(L.source), test: (r, v) => r.c.source === v },
          { key: 'seg', label: 'الشريحة', options: [['none', 'لم يطلب بعد'], ['one', 'طلب مرة'], ['repeat', 'عاد وطلب'], ['sleep', 'غائب 60 يوماً'], ['wallet', 'في محفظته رصيد'], ['mkt', 'يقبل التسويق']], test: (r, v) => (v === 'none' ? !r.orders : v === 'one' ? r.orders === 1 : v === 'repeat' ? r.orders > 1 : v === 'sleep' ? r.orders && db.now - r.c.lastActive > 60 * DAY : v === 'wallet' ? r.bal > 0 : r.c.marketing) },
          { key: 'lang', label: 'اللغة', options: [['ar', 'العربية'], ['en', 'English']], test: (r, v) => r.c.lang === v },
        ],
        cols: [
          { key: 'name', label: 'العميل', cell: r => `<div class="who">${U.avatar(r.c.name)}<div><b>${h(r.c.name)}</b><span>${hb(r.c.id)} · ${F.phone(r.c.phone)}</span></div></div>`, sort: r => r.c.name, csv: r => r.c.name },
          { key: 'id', label: 'الرقم', cls: 'hide', cell: () => '', csv: r => r.c.id },
          { key: 'city', label: 'المدينة', cell: r => `${h(r.c.city)}<div class="sub muted small">حي ${h(r.c.district)}</div>`, sort: r => r.c.city, csv: r => `${r.c.city} / ${r.c.district}` },
          { key: 'since', label: 'انضم', cell: r => `<span class="small">${h(F.date(r.c.createdAt))}</span>`, sort: r => r.c.createdAt, csv: r => F.dayKey(r.c.createdAt) },
          { key: 'orders', label: 'الطلبات', num: true, cell: r => n(r.orders), sort: r => r.orders, csv: r => r.orders },
          { key: 'spent', label: 'أنفق', num: true, cell: r => money(r.spent), sort: r => r.spent, csv: r => (r.spent / 100).toFixed(2) },
          { key: 'bal', label: 'المحفظة', num: true, cell: r => (r.bal ? money(r.bal) : '<span class="muted">—</span>'), sort: r => r.bal, csv: r => (r.bal / 100).toFixed(2) },
          { key: 'last', label: 'آخر نشاط', cell: r => `<span class="small">${F.ago(r.c.lastActive, db.now)}</span>`, sort: r => r.c.lastActive, csv: r => F.dayKey(r.c.lastActive) },
          { key: 'src', label: 'جاء من', cell: r => `<span class="small">${h(L.source[r.c.source])}</span>`, sort: r => r.c.source, csv: r => L.source[r.c.source] },
        ],
      });

      const html = `
        ${U.phead(db, 'العملاء', 'حسابات تطبيق العميل: من سجّل ومن طلب ومن عاد، وكل عميل بطلباته ومحفظته ودعمه.')}
        ${U.source('حقول الحساب كما يحفظها تطبيق العميل (الاسم، الجوال، المدينة، اللغة، موافقة التسويق، العناوين، السيارات، كود الدعوة). الأسماء والأرقام تجريبية، والجوال لا يظهر كاملاً هنا ولا في أي تصدير.')}
        ${tiles}
        <div class="grid g3 section">
          ${U.viz({ title: 'كم طلباً لكل عميل', sub: 'كل العملاء حتى اليوم.', chart: Ch.dist(perRows, { color: 's2' }), table: { cols: ['الطلبات', 'العملاء'], rows: perRows.map(([a, b]) => [a, n(b)]) } })}
          ${U.card(Ch.bars(Object.entries(cities).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v }))), { title: 'المدن' })}
          ${U.card(Ch.split([{ label: 'العربية', value: langs.ar, cls: 's1' }, { label: 'English', value: langs.en, cls: 's2' }]) + `<p class="muted small" style="margin-top:12px">العناوين المحفوظة: ${bidi(F.n1(db.customers.reduce((s, c) => s + c.addresses, 0) / db.customers.length))} لكل عميل. لديهم سيارة محفوظة: ${pct(db.customers.filter(c => c.vehicles).length, db.customers.length)}.</p>`, { title: 'لغة التطبيق', sub: 'يختارها العميل في أول فتح، ويغيّرها من «المزيد».' })}
        </div>
        ${U.section('كل العملاء', '<div id="t"></div>', 'اضغط العميل لطلباته ومحفظته وطوابعه وتذاكره.')}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
