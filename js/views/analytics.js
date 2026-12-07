// التحليل: the analysis a specialist reads: where people drop, what sells where and when, why
// orders end, who comes back, and the findings written out with their numbers.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, M = XD.m, L = XD.L;
  const { h, hb, bidi, n, money, pct, pctOf, DAY } = F;

  const STEPS = [
    ['home_viewed', 'فتح الرئيسية'], ['category_selected', 'اختار قسماً'], ['service_viewed', 'فتح صفحة خدمة'],
    ['option_selected', 'اختار خياراً'], ['schedule_opened', 'فتح المواعيد'], ['cart_viewed', 'فتح السلة'],
    ['checkout_started', 'بدأ الدفع'], ['payment_succeeded', 'نجح الدفع'],
  ];
  const daysIn = (db, w) => db.daily.filter(d => d.d0 >= F.dayStart(w.from) && d.d0 < w.to);
  const daysPrev = (db, w) => (w.all || !w.hasPrev ? [] : db.daily.filter(d => d.d0 >= F.dayStart(w.prevFrom) && d.d0 < F.dayStart(w.from)));
  const sumF = (days, key) => days.reduce((s, d) => s + d.funnel[key], 0);

  /** Demand by weekday × hour, over the period or the last 4 weeks if that is longer. */
  function heatOf(db, w) {
    const from = Math.min(w.from, db.today0 - 27 * DAY);
    const m = Array.from({ length: 7 }, () => new Array(24).fill(0));
    for (const o of db.orders) if (o.createdAt >= from && o.createdAt < w.to) { const d = new Date(o.createdAt); m[d.getUTCDay()][d.getUTCHours()]++; }
    return { m, from };
  }

  /** The findings, each with its number and where to act on it. */
  function insights(db, w) {
    const out = [];
    const days = daysIn(db, w);
    // 1. The biggest leak in the funnel.
    const v = STEPS.map(([k]) => sumF(days, k));
    let worst = -1, worstKeep = 2;
    for (let i = 1; i < v.length; i++) { const keep = v[i - 1] ? v[i] / v[i - 1] : 1; if (keep < worstKeep) { worstKeep = keep; worst = i; } }
    if (worst > 0 && v[0]) out.push({ icon: 'filter', tone: 'warn', go: 'analytics', title: `أكبر تسرّب: من «${STEPS[worst - 1][1]}» إلى «${STEPS[worst][1]}»`, text: `يكمل ${pctOf(worstKeep)} فقط. من كل ${bidi(n(1000))} يفتحون الرئيسية يدفع ${bidi(n(v[v.length - 1] / v[0] * 1000))}.` });
    // 2. Conversion by section.
    const conv = convByCat(db, days).filter(c => c.views > 50);
    if (conv.length > 2) {
      const best = conv[0], low = conv[conv.length - 1];
      out.push({ icon: 'trendUp', tone: 'good', go: 'catalog/' + best.id, title: `«${h(best.ar)}» يحوّل أكثر: ${pctOf(best.conv, 1)}`, text: `و«${h(low.ar)}» أقل الأقسام: ${pctOf(low.conv, 1)} من مشاهدات الخدمة إلى دفع. راجع أسعاره وصوره وتوفر مواعيده.` });
    }
    // 3. The peak.
    const { m } = heatOf(db, w);
    let pk = [0, 0], pv = -1;
    m.forEach((row, d) => row.forEach((x, hr) => { if (x > pv) { pv = x; pk = [d, hr]; } }));
    if (pv > 0) out.push({ icon: 'clock', tone: 'info', go: 'analytics', title: `ذروة الطلب: ${F.WEEKDAYS[pk[0]]} ${F.hourLabel(pk[1])}`, text: 'وقت الإنشاء لا وقت الزيارة. أنسب وقت للإشعارات التسويقية قبلها بساعة، وأكثر وقت يحتاج تأكيداً سريعاً من المزودين.' });
    // 4. Lateness and rating.
    const rated = db.orders.filter(o => o.review && o.delay != null && P.inW(o.review.at, w));
    const avg = a => (a.length ? a.reduce((s, o) => s + o.review.stars, 0) / a.length : null);
    const onT = avg(rated.filter(o => o.delay <= 5)), late = avg(rated.filter(o => o.delay >= 20));
    if (onT && late) out.push({ icon: 'timer', tone: 'bad', go: 'workers', title: `التأخر 20 دقيقة يُنزل التقييم من ${bidi(F.n1(onT))} إلى ${bidi(F.n1(late))}`, text: `أقوى عامل في رضا العميل في هذه الأرقام. الوصول في الموعد ${pctOf(M.kpis(db, w).onTime.cur)}.` });
    // 5. Why orders end.
    const canc = db.orders.filter(o => o.cancel && P.inW(o.cancel.at, w));
    if (canc.length) {
      const by = {};
      for (const o of canc) by[o.cancel.reason] = (by[o.cancel.reason] || 0) + 1;
      const [top, c] = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      const fees = canc.filter(o => o.cancel.fee).length;
      out.push({ icon: 'circleX', tone: 'warn', go: 'orders', title: `أول سبب للإلغاء: «${h(L.cancelReason[top])}» (${pct(c, canc.length)})`, text: `${F.count(canc.length, F.W.order)} أُلغيت في المدى، ${bidi(n(fees))} منها برسوم إلغاء متأخر.` });
    }
    // 6. Who comes back.
    const inOrders = db.orders.filter(o => P.inW(o.createdAt, w));
    const back = inOrders.filter(o => { const c = db.customerBy[o.customerId]; return c.firstOrderAt < F.dayStart(w.from); }).length;
    if (inOrders.length) out.push({ icon: 'repeat', tone: 'info', go: 'customers', title: `${pct(back, inOrders.length)} من الطلبات من عملاء عائدين`, text: 'عميل طلب قبل بداية المدى. الباقات وطوابع الولاء و«اطلب مرة أخرى» هي ما يرفع هذه النسبة.' });
    // 7. Payment failures.
    const fails = days.reduce((s, d) => s + d.payFail.declined + d.payFail.failed + d.payFail.cancelled, 0);
    const paid = sumF(days, 'payment_succeeded');
    if (paid) out.push({ icon: 'card', tone: fails / (fails + paid) > 0.07 ? 'warn' : 'info', go: 'finance', title: `${pct(fails, fails + paid, 1)} من محاولات الدفع لم تنجح`, text: `${bidi(n(fails))} محاولة: رفض من البنك، أو خطأ، أو أغلق العميل البوابة. التطبيق يُبقي السلة ويعرض طريقة أخرى.` });
    // 8. Extra work.
    const ex = db.orders.flatMap(o => o.extras).filter(e => e.decidedAt && P.inW(e.decidedAt, w));
    if (ex.length) { const ok = ex.filter(e => e.state === 'approved'); out.push({ icon: 'field', tone: 'info', go: 'field', title: `العميل يوافق على ${pct(ok.length, ex.length)} من طلبات العمل الإضافي`, text: `أضافت ${money(ok.reduce((s, e) => s + e.price, 0))} في المدى، ولا شيء منه نُفذ قبل موافقة العميل ودفعه.` }); }
    // 9. Quotes.
    const qs = db.quotes.filter(q => P.inW(q.createdAt, w));
    if (qs.length) out.push({ icon: 'quote', tone: 'info', go: 'quotes', title: `${pct(qs.filter(q => q.stage === 'accepted').length, qs.length)} من طلبات عرض السعر انتهت بطلب`, text: `${pct(qs.filter(q => !q.offers.length).length, qs.length)} لم يصلها أي عرض: نقص مزودين في تلك الأقسام والمدن.` });
    return out;
  }
  XD.insights = insights;

  function convByCat(db, days) {
    const o = {}, v = {};
    for (const d of days) {
      for (const [k, x] of Object.entries(d.byCat)) o[k] = (o[k] || 0) + x;
      for (const [k, x] of Object.entries(d.byCatViews)) v[k] = (v[k] || 0) + x;
    }
    return Object.keys(v).map(id => ({ id, ar: db.cat[id].ar, orders: o[id] || 0, views: v[id], conv: v[id] ? (o[id] || 0) / v[id] : 0 })).sort((a, b) => b.conv - a.conv);
  }

  XD.views.add('analytics', {
    title: 'التحليل', icon: 'chart', group: 'عام',
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db);
      const days = daysIn(db, w), prevDays = daysPrev(db, w);
      const ins = insights(db, w);

      // Funnel.
      const steps = STEPS.map(([k, label]) => ({ label, event: k, value: sumF(days, k) }));
      const fr = k => sumF(days, k), frp = k => (prevDays.length ? sumF(prevDays, k) : null);
      const fail = k => days.reduce((s, d) => s + d.payFail[k], 0);
      const failAll = fail('declined') + fail('failed') + fail('cancelled');
      const convAll = steps[0].value ? steps[steps.length - 1].value / steps[0].value : null;
      const convPrev = prevDays.length && sumF(prevDays, 'home_viewed') ? sumF(prevDays, 'payment_succeeded') / sumF(prevDays, 'home_viewed') : null;

      const friction = U.tiles([
        { label: 'التحويل الكلي', icon: 'filter', value: pctOf(convAll, 2), delta: U.dPts(convAll, convPrev, 'up', 100, 2), tip: 'نجح الدفع ÷ فتح الرئيسية.' },
        { label: 'بحثوا', icon: 'search', value: n(fr('search_started')), sub: `${pct(fr('search_started'), fr('home_viewed'))} من الزيارات`, tip: 'search_started' },
        { label: 'تنبيه الحد الأدنى', icon: 'warn', value: n(fr('minimum_order_warning_shown')), delta: P.delta(fr('minimum_order_warning_shown'), frp('minimum_order_warning_shown'), { good: 'down' }), tip: 'minimum_order_warning_shown: السلة أقل من الحد الأدنى للمزود.' },
        { label: 'كود مرفوض', icon: 'tag', value: n(fr('discount_rejected')), delta: P.delta(fr('discount_rejected'), frp('discount_rejected'), { good: 'down' }), tip: 'discount_rejected: منتهٍ أو لقسم آخر أو لا يُجمع مع خصم المزود.' },
        { label: 'لا مواعيد متاحة', icon: 'calendar', value: n(fr('schedule_unavailable')), delta: P.delta(fr('schedule_unavailable'), frp('schedule_unavailable'), { good: 'down' }), tip: 'schedule_unavailable: فتح المواعيد ولم يجد وقتاً.' },
        { label: 'دفع لم ينجح', icon: 'card', value: n(failAll), sub: `رفض ${bidi(n(fail('declined')))} · خطأ ${bidi(n(fail('failed')))} · أغلق ${bidi(n(fail('cancelled')))}`, tip: 'PayOutcome في تطبيق العميل: declined / failed / cancelled.' },
      ], 'g3');

      // Conversion by section.
      const conv = convByCat(db, days);
      const convBars = Ch.bars(conv.map(c => ({ label: c.ar, value: c.conv, sub: `${bidi(n(c.orders))} من ${bidi(n(c.views))}`, go: 'catalog/' + c.id, tip: `${c.ar}: ${n(c.orders)} طلب من ${n(c.views)} مشاهدة خدمة` })), { fmt: v => pctOf(v, 1), showPct: false, color: 's2' });

      // Heat.
      const hm = heatOf(db, w);
      const heat = Ch.heat(hm.m, F.WEEKDAYS, Array.from({ length: 24 }, (_, i) => F.hourLabel(i)), { tip: (r, c, v) => `${F.WEEKDAYS[r]} ${F.hourLabel(c)}: ${n(v)} طلب` });

      // Visit windows and lead time.
      const inW = db.orders.filter(o => P.inW(o.createdAt, w));
      const win = {};
      for (const o of inW) { const hr = new Date(o.slot.start).getUTCHours(); win[hr] = (win[hr] || 0) + 1; }
      const winRows = Object.keys(win).map(Number).sort((a, b) => a - b).map(hr => ({ label: F.hourLabel(hr), value: win[hr], tip: `من ${F.hourLabel(hr)} إلى ${F.hourLabel((hr + 2) % 24)}: ${n(win[hr])} طلب` }));
      const lead = [0, 0, 0, 0];
      for (const o of inW) lead[Math.min(3, Math.round((F.dayStart(o.slot.start) - F.dayStart(o.createdAt)) / DAY))]++;
      const leadNames = ['نفس اليوم', 'اليوم التالي', 'بعد يومين', '3 أيام فأكثر'];

      // Cancellations.
      const canc = db.orders.filter(o => o.cancel && P.inW(o.cancel.at, w));
      const reasons = {};
      for (const o of canc) reasons[o.cancel.reason] = (reasons[o.cancel.reason] || 0) + 1;
      const byActor = { customer: 0, provider: 0, system: 0, panel: 0 };
      for (const o of canc) byActor[o.cancel.by] = (byActor[o.cancel.by] || 0) + 1;

      // Payment methods.
      const meth = {};
      for (const o of inW) if (o.method !== 'none') meth[o.method] = (meth[o.method] || 0) + 1;
      const methItems = Object.entries(meth).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: L.method[k].ar, value: v }));

      // Cohorts: by sign-up month.
      const cohorts = {};
      for (const c of db.customers) {
        const d = new Date(c.createdAt), key = d.getUTCFullYear() * 12 + d.getUTCMonth();
        const x = (cohorts[key] = cohorts[key] || { key, n: 0, ordered: 0, repeat: 0, orders: 0, spend: 0 });
        x.n++;
        const os = c.orderIds.map(id => db.orderBy[id]).filter(o => o.status !== 'cancelled');
        if (os.length) x.ordered++;
        if (os.length > 1) x.repeat++;
        x.orders += os.length;
        x.spend += os.reduce((s, o) => s + o.total, 0);
      }
      const coRows = Object.values(cohorts).sort((a, b) => b.key - a.key).map(x => [
        `${F.MONTHS[x.key % 12]} ${bidi(Math.floor(x.key / 12))}`, n(x.n), pct(x.ordered, x.n), pct(x.repeat, x.n), bidi(F.n1(x.orders / x.n)), money(x.spend / x.n),
      ]);

      // Cities.
      const city = {};
      for (const o of inW) { const c = (city[o.address.city] = city[o.address.city] || { n: 0, sum: 0, paid: 0 }); c.n++; if (o.total > 0) { c.sum += o.total; c.paid++; } }
      const cityItems = Object.entries(city).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => ({ label: k, value: v.n, sub: `متوسط ${money(v.paid ? v.sum / v.paid : 0)}` }));

      // Acquisition.
      const signups = db.customers.filter(c => P.inW(c.createdAt, w));
      const src = {};
      for (const c of signups) src[c.source] = (src[c.source] || 0) + 1;
      const firstIn = signups.filter(c => c.firstOrderAt && c.firstOrderAt - c.createdAt < 7 * DAY).length;

      const html = `
        ${U.phead(db, 'التحليل', 'قراءة مختص: أين يتسرب العملاء، ما الذي يُطلب ومتى وأين، لماذا تنتهي الطلبات، ومن يعود.')}
        ${U.source('القمع وأحداثه بأسماء PRD §13. تطبيق العميل لا يرسل هذه الأحداث بعد (لا خادم تحليلات)، فهي هنا من التشغيل التجريبي، مبنية من الطلبات التي وصلت كل قسم فعلاً في كل يوم. بقية الصفحة من الطلبات نفسها.')}
        ${U.section('ما تقوله الأرقام', ins.length ? `<div class="grid g2">${ins.map(x => `<div class="card click-card" data-go="${h(x.go)}" tabindex="0" role="link" style="cursor:pointer"><div class="list-row" style="border:0;padding:0">${U.badge('', x.tone, x.icon)}<div class="grow"><b>${x.title}</b><span>${x.text}</span></div></div></div>`).join('')}</div>` : U.empty('لا بيانات كافية في هذا المدى.'), 'كل ملاحظة تُحسب الآن من أرقام المدى، وتفتح المكان الذي يُتصرف منه.')}
        ${U.section('قمع الحجز', `<div class="grid g2"><div class="span2">${U.card(Ch.funnel(steps), { title: 'من فتح التطبيق إلى نجاح الدفع', sub: 'كل خطوة مقارنة بالأولى، ونسبة من بقي من الخطوة قبلها.' })}</div></div>${friction}`)}
        <div class="grid g2 section">
          ${U.card(convBars, { title: 'التحويل حسب القسم', sub: 'طلبات مدفوعة ÷ مشاهدات صفحات خدماته.' })}
          ${U.viz({ title: 'متى يطلبون', sub: `يوم الأسبوع × الساعة، من ${h(F.day(hm.from))}. وقت إنشاء الطلب.`, chart: heat, table: { cols: ['اليوم', ...Array.from({ length: 24 }, (_, i) => F.hourLabel(i))], rows: hm.m.map((r, i) => [F.WEEKDAYS[i], ...r.map(n)]) } })}
        </div>
        <div class="grid g2 section">
          ${U.viz({ title: 'المواعيد المحجوزة', sub: 'نوافذ الزيارة ذات الساعتين في التطبيق (SampleCatalog._windows).', chart: Ch.columns(winRows, { every: 1, color: 's3' }), table: { cols: ['تبدأ', 'الطلبات'], rows: winRows.map(r => [r.label, n(r.value)]) } })}
          ${U.card(Ch.split(lead.map((v, i) => ({ label: leadNames[i], value: v, cls: ['s1', 's2', 's3', 's6'][i] }))), { title: 'كم قبل الموعد يحجزون', sub: 'الفرق بين يوم الطلب ويوم الزيارة.' })}
        </div>
        <div class="grid g2 section">
          ${U.card(Ch.bars(Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: L.cancelReason[k] || k, value: v })), { color: 's5' }) + `<div style="margin-top:14px">${Ch.split([
            { label: 'العميل', value: byActor.customer, cls: 's1' }, { label: 'المزود', value: byActor.provider, cls: 's2' },
            { label: 'النظام (غياب المزود)', value: byActor.system, cls: 's3' }, { label: 'اللوحة', value: byActor.panel || 0, cls: 's6' }])}</div>`, { title: 'لماذا تُلغى الطلبات', sub: `${F.count(canc.length, F.W.order)} في المدى، بتاريخ الإلغاء. الأسباب كما يختارها العميل في التطبيق (CancelReason).` })}
          ${U.card(Ch.bars(methItems, { color: 's6' }), { title: 'طرق الدفع', sub: `التقسيط متاح من ${money(db.real.catalog.pay.instalmentMin)} إلى ${money(db.real.catalog.pay.instalmentMax)} (PayConfig).` })}
        </div>
        ${U.section('العملاء حسب شهر التسجيل', U.card(`<div class="table-scroll"><table class="tbl"><thead><tr><th>شهر التسجيل</th><th class="num">سجّلوا</th><th class="num">طلبوا مرة على الأقل</th><th class="num">طلبوا أكثر من مرة</th><th class="num">طلبات لكل عميل</th><th class="num">إنفاق لكل عميل</th></tr></thead><tbody>${coRows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'num' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`), 'كل شهر مجموعة: كم منهم طلب، وكم عاد، وكم أنفق حتى اليوم. الأشهر الأحدث لم يمضِ عليها وقت كافٍ للعودة. لا يتبع المدى.')}
        <div class="grid g2 section">
          ${U.card(Ch.bars(cityItems, { color: 's2' }), { title: 'المدن', sub: 'طلبات المدى ومتوسط قيمة الطلب المدفوع في كل مدينة.' })}
          ${U.card(Ch.split(Object.entries(src).map(([k, v], i) => ({ label: L.source[k], value: v, cls: XD.charts.SERIES[i] }))) + `<p class="muted small" style="margin-top:10px">${pct(firstIn, signups.length)} من المسجلين في المدى طلبوا خلال أسبوعهم الأول.</p>`, { title: 'من أين جاء العملاء الجدد', sub: `${F.count(signups.length, F.W.customer)} سجّلوا في المدى.` })}
        </div>`;
      return U.mount(html, ctx);
    },
  });
})();
