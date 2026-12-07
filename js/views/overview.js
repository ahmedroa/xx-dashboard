// نظرة عامة: what needs someone now, the period's headline numbers, the days, and the two apps.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, M = XD.m, L = XD.L;
  const { h, bidi, n, money, pctOf } = F;

  XD.views.add('overview', {
    title: 'نظرة عامة', icon: 'overview', group: 'عام',
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db), k = M.kpis(db, w), mo = k.money;
      const att = M.attention(db);
      const C = db.real.catalog, A = window.XD_APPS;

      const tiles = U.tiles([
        { label: 'الطلبات', icon: 'orders', value: n(k.orders.cur), delta: P.delta(k.orders.cur, k.orders.prev), go: 'orders', tip: 'كل طلب خدمة أُنشئ في المدى، بتاريخ إنشائه، أياً كانت حالته الآن.' },
        { label: 'صافي المبيعات', icon: 'money', value: money(mo.net.cur, { short: true }), delta: P.delta(mo.net.cur, mo.net.prev, { fmt: v => money(v, { short: true }) }), go: 'finance', tip: 'الخدمات والباقات والإضافي والمتجر، ناقص ما استُرد. تشمل الضريبة كما يعرضها التطبيق.' },
        { label: 'متوسط قيمة الطلب', icon: 'receipt', value: money(k.aov.cur), delta: P.delta(k.aov.cur || 0, k.aov.prev, { fmt: v => money(v) }), go: 'finance', tip: 'مبالغ طلبات الخدمة المدفوعة ÷ عددها. طلبات الباقات خارجها لأن مبلغها صفر.' },
        { label: 'عملاء جدد', icon: 'userPlus', value: n(k.signups.cur), delta: P.delta(k.signups.cur, k.signups.prev), go: 'customers', tip: 'حسابات أُنشئت في المدى.' },
        { label: 'نسبة الإكمال', icon: 'check', value: pctOf(k.completion.cur), sub: `من ${F.count(k.ended.cur, F.W.visit)} انتهت`, delta: U.dPts(k.completion.cur, k.completion.prev), go: 'orders', tip: 'الزيارات التي حلّ موعدها في المدى وأُغلقت: المكتملة ÷ (المكتملة + الملغاة).' },
        { label: 'نسبة الإلغاء', icon: 'circleX', value: pctOf(k.cancelRate.cur), delta: U.dPts(k.cancelRate.cur, k.cancelRate.prev, 'down'), go: 'analytics', tip: 'عكس نسبة الإكمال: كل إلغاء، من العميل أو المزود أو بعدم الحضور.' },
        { label: 'تقييم العملاء', icon: 'star', value: U.stars(k.rating.cur), sub: F.count(k.rated.cur, F.W.rating), delta: U.dPts(k.rating.cur, k.rating.prev, 'up', 1, 2), go: 'reviews', tip: 'متوسط نجوم المزود في التقييمات المكتوبة في المدى، بلا المخفي.' },
        { label: 'الوصول في الموعد', icon: 'timer', value: pctOf(k.onTime.cur), sub: `من ${F.count(k.visits.cur, F.W.visit)}`, delta: U.dPts(k.onTime.cur, k.onTime.prev), go: 'workers', tip: 'وصل العامل خلال 5 دقائق من بداية الموعد أو قبلها.' },
      ], 'g4');

      const alerts = att.length ? `<div class="list alert-list">${att.map(a => `
        <div class="list-row click tone-${a.tone}" data-go="${h(a.go)}" tabindex="0" role="link">${XD.icon(a.icon, 18)}<div class="grow"><b>${h(a.text)}</b></div><span class="badge ${a.tone}">${bidi(n(a.count))}</span>${XD.icon('chevL', 16)}</div>`).join('')}</div>`
        : U.callout('لا شيء ينتظر أحداً الآن.', 'good', 'ok');

      const perOrders = M.perDay(db, db.orders, o => o.createdAt);
      const orderRows = M.dayRows(db, w, perOrders).map(r => ({ ...r, tip: `${F.day(r.d0)}: ${F.count(r.value, F.W.order)}` }));
      const sales = M.perDay(db, db.orders.filter(o => o.total > 0), o => o.createdAt, o => o.total);
      const pk = M.perDay(db, db.packagesSold, x => x.boughtAt, x => x.price);
      const st = M.perDay(db, db.storeOrders.filter(s => s.status !== 'cancelled'), s => s.at, s => s.total);
      const gross = sales.map((v, i) => v + pk[i] + st[i]);
      const salesRows = M.dayRows(db, w, gross).map(r => ({ ...r, tip: `${F.day(r.d0)}: ${money(r.value)}` }));

      const inW = o => P.inW(o.createdAt, w);
      const byCat = {};
      for (const o of db.orders) if (inW(o)) byCat[o.categoryId] = (byCat[o.categoryId] || 0) + 1;
      const catItems = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: db.cat[id].ar, value: v, go: 'catalog/' + id }));

      // Today in the field.
      const todayJobs = db.jobs.filter(j => j.start >= db.today0 && j.start < db.today0 + F.DAY);
      const js = s => todayJobs.filter(j => s.includes(j.status)).length;
      const unassigned = db.orders.filter(o => o.slot.start >= db.today0 && o.slot.start < db.today0 + F.DAY && !o.workerId && o.status !== 'cancelled').length;
      const today = U.tiles([
        { label: 'زيارات اليوم', icon: 'calendar', value: n(todayJobs.length), sub: `${n(js(['completed']))} انتهت · ${n(js(['onTheWay', 'arrived', 'working']))} الآن`, go: 'dispatch' },
        { label: 'بلا عامل اليوم', icon: 'assign', value: n(unassigned), tone: unassigned ? 'bad' : '', go: 'dispatch' },
        { label: 'عمال على رأس العمل', icon: 'worker', value: `${n(db.workers.filter(x => x.onDuty).length)} <span class="muted small">من ${n(db.workers.length)}</span>`, go: 'workers' },
        { label: 'تذاكر مفتوحة', icon: 'support', value: n(db.tickets.filter(t => t.status !== 'resolved').length), go: 'support' },
      ], 'g4');

      const real = U.tiles([
        { label: 'الأقسام والخدمات', icon: 'catalog', value: `${n(C.categories.length)} <span class="muted small">/</span> ${n(C.services.length)}`, sub: `${n(C.subcategories.length)} قسماً فرعياً`, go: 'catalog' },
        { label: 'المزودون والعروض', icon: 'provider', value: `${n(C.providers.length)} <span class="muted small">/</span> ${n(C.offerings.length)}`, sub: 'كل عرض = خدمة عند مزود بأسعاره', go: 'providers' },
        { label: 'تطبيق العامل', icon: 'worker', value: `${n(db.real.worker.workers.length)} <span class="muted small">عاملان،</span> ${n(db.real.worker.workers.reduce((s, x) => s + x.jobs.length, 0))} <span class="muted small">مهمة</span>`, sub: 'أسبوعهما التجريبي كما في التطبيق', go: 'workers' },
        { label: 'الاختبارات', icon: 'tests', value: n(A.customer.tests + A.worker.tests), sub: `${n(A.customer.tests)} العميل · ${n(A.worker.tests)} العامل`, go: 'apps' },
      ], 'g4');

      const ins = XD.insights ? XD.insights(db, w).slice(0, 4) : [];

      const html = `
        ${U.phead(db, 'نظرة عامة', 'كل ما في تطبيق العميل وتطبيق العامل في مكان واحد: التشغيل والمال والعملاء والميدان والكتالوج.')}
        ${U.callout(`<b>كيف تُقرأ هذه اللوحة:</b> الكتالوج والأسعار والقواعد وأسبوع تطبيق العامل حقيقية من كود التطبيقين ${U.real()}. أما الطلبات والعملاء والمدفوعات فتشغيل تجريبي ${U.demo()} مبني بقواعد التطبيقين نفسها، لأن الخادم لم يُبنَ بعد. حين يُربط الخادم تُستبدل قراءة واحدة (js/core/source.js) وتبقى الصفحات كما هي.`, 'info', 'info')}
        ${U.section('يحتاج انتباهاً الآن', alerts, 'مرتبة من الأشد. كل سطر يفتح المكان الذي يُحل منه.')}
        ${U.section('أرقام المدى', tiles, 'المقارنة دائماً بفترة بنفس الطول قبلها مباشرة؛ «اليوم» يُقارن بأمس حتى نفس الساعة.')}
        <div class="grid g2 section">
          ${U.viz({ title: 'الطلبات كل يوم', sub: 'بتاريخ الإنشاء. الأيام قبل المدى باهتة للسياق.', chart: Ch.columns(orderRows, { fmt: n }), table: { cols: ['اليوم', 'الطلبات'], rows: orderRows.slice().reverse().map(r => [F.day(r.d0), n(r.value)]) } })}
          ${U.viz({ title: 'المبيعات كل يوم', sub: 'الخدمات والباقات والمتجر، قبل الاسترداد.', chart: Ch.columns(salesRows, { fmt: v => money(v, { short: true }), tick: F.riyalsTick, color: 's2' }), table: { cols: ['اليوم', 'المبيعات'], rows: salesRows.slice().reverse().map(r => [F.day(r.d0), money(r.value)]) } })}
        </div>
        <div class="grid g2 section">
          ${U.card(Ch.bars(catItems, { limit: 9 }), { title: 'الطلبات حسب القسم', sub: 'في المدى. اضغط القسم لترى خدماته.' })}
          ${U.card(ins.length ? `<div class="list">${ins.map(x => `<div class="list-row click" data-go="${h(x.go)}" tabindex="0" role="link">${XD.icon(x.icon, 18)}<div class="grow"><b>${x.title}</b><span>${x.text}</span></div></div>`).join('')}</div><p style="margin-top:10px">${U.link('كل التحليل ←', 'analytics')}</p>` : U.empty('لا ملاحظات.'), { title: 'أبرز ما في التحليل', sub: 'تُحسب من أرقام المدى نفسها.' })}
        </div>
        ${U.section('اليوم في الميدان', today)}
        ${U.section('التطبيقان كما هما في الكود', real, 'هذه الأرقام من الكود نفسه، لا من التشغيل التجريبي. تتجدد بـ tool/refresh.sh.')}`;
      return U.mount(html, ctx);
    },
  });
})();
