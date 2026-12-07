// العمال: every worker with their numbers over the period, and the rules their app follows.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, M = XD.m, L = XD.L;
  const { h, hb, bidi, n, pct, pctOf, money } = F;

  XD.views.add('workers', {
    title: 'العمال', icon: 'worker', group: 'التشغيل',
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db), R = db.real.worker.rules;
      const jobsIn = db.jobs.filter(j => P.inW(j.start, w) && j.start <= db.now);
      const stats = M.workerStats(db, jobsIn);
      const all = Object.values(stats).reduce((a, s) => { for (const k in s) a[k] = (a[k] || 0) + s[k]; return a; }, {});
      const rows = db.workers.map(x => ({ w: x, s: stats[x.id] || { jobs: 0, done: 0, failed: 0, cancelled: 0, onTime: 0, arrived: 0, delay: 0, stars: 0, rated: 0, issues: 0, extras: 0, extrasOk: 0 } }));

      const tiles = U.tiles([
        { label: 'العمال', icon: 'users', value: n(db.workers.length), sub: `${n(db.workers.filter(x => x.onDuty).length)} على رأس العمل · ${n(Object.keys(db.teams).length)} منشأة` },
        { label: 'مهام انتهى وقتها', icon: 'checks', value: n(all.jobs || 0), sub: `${n(all.done || 0)} مكتملة · ${n(all.failed || 0)} متعذرة` },
        { label: 'الوصول في الموعد', icon: 'timer', value: all.arrived ? pct(all.onTime, all.arrived) : F.dash, sub: all.arrived ? `متوسط التأخر ${F.count(Math.round(all.delay / all.arrived), F.W.minute)}` : '' },
        { label: 'تقييم العملاء', icon: 'star', value: all.rated ? U.stars(all.stars / all.rated) : F.dash, sub: F.count(all.rated || 0, F.W.rating) },
        { label: 'بلاغات الميدان', icon: 'flag', value: n(all.issues || 0), go: 'field' },
        { label: 'قبول الإضافي', icon: 'field', value: all.extras ? pct(all.extrasOk, all.extras) : F.dash, sub: `${n(all.extrasOk || 0)} من ${n(all.extras || 0)}`, go: 'field' },
      ], 'g3');

      // Lateness distribution.
      const buckets = [['في الموعد أو قبله', 0], ['5–10 د', 0], ['10–20 د', 0], ['20–30 د', 0], ['أكثر من 30', 0]];
      for (const j of jobsIn) if (j.delay != null) buckets[j.delay <= 5 ? 0 : j.delay <= 10 ? 1 : j.delay <= 20 ? 2 : j.delay <= 30 ? 3 : 4][1]++;

      const table = U.table({
        rows, pageSize: 25, sortBy: 'jobs', csv: { name: 'xx-workers' }, onRow: r => XD.open.worker(r.w.id),
        search: { placeholder: 'الاسم، المنشأة، الحي', text: r => `${r.w.name} ${r.w.providerName} ${r.w.areas.join(' ')} ${r.w.city}` },
        filters: [
          { key: 'prov', label: 'المنشأة', options: Object.keys(db.teams).map(id => [id, db.providerName(id)]).sort((a, b) => a[1].localeCompare(b[1], 'ar')), test: (r, v) => r.w.provider === v },
          { key: 'city', label: 'المدينة', options: db.CITIES.map(c => [c.ar, c.ar]), test: (r, v) => r.w.city === v },
          { key: 'duty', label: 'الحالة', options: [['on', 'على رأس العمل'], ['off', 'أوقف الإسناد']], test: (r, v) => r.w.onDuty === (v === 'on') },
          { key: 'src', label: 'المصدر', options: [['worker-app', 'من تطبيق العامل'], ['demo', 'تجريبي']], test: (r, v) => r.w.source === v },
        ],
        cols: [
          { key: 'name', label: 'العامل', cell: r => `<div class="who">${U.avatar(r.w.name)}<div><b>${h(r.w.name)}</b><span>${h(r.w.providerName)}</span></div></div>`, sort: r => r.w.name, csv: r => r.w.name },
          { key: 'prov', label: 'المنشأة', cls: 'hide', cell: () => '', csv: r => r.w.providerName },
          { key: 'city', label: 'المدينة والمناطق', cell: r => `${h(r.w.city)}<div class="sub muted small">${h(F.trim(r.w.areas.join('، '), 40))}</div>`, sort: r => r.w.city, csv: r => `${r.w.city}: ${r.w.areas.join('، ')}` },
          { key: 'shift', label: 'الساعات', cell: r => `<span class="small">${F.hourLabel(r.w.shiftStart)} – ${F.hourLabel(r.w.shiftEnd)}</span>`, csv: r => `${r.w.shiftStart}-${r.w.shiftEnd}` },
          { key: 'jobs', label: 'المهام', num: true, cell: r => n(r.s.jobs), sort: r => r.s.jobs, csv: r => r.s.jobs },
          { key: 'done', label: 'الإكمال', num: true, cell: r => (r.s.jobs ? pct(r.s.done, r.s.done + r.s.failed + r.s.cancelled) : F.dash), sort: r => (r.s.jobs ? r.s.done / r.s.jobs : -1), csv: r => r.s.done },
          { key: 'ontime', label: 'في الموعد', num: true, cell: r => (r.s.arrived ? pct(r.s.onTime, r.s.arrived) : F.dash), sort: r => (r.s.arrived ? r.s.onTime / r.s.arrived : -1), csv: r => (r.s.arrived ? (r.s.onTime / r.s.arrived).toFixed(3) : '') },
          { key: 'stars', label: 'التقييم', num: true, cell: r => (r.s.rated ? U.stars(r.s.stars / r.s.rated) : F.dash), sort: r => (r.s.rated ? r.s.stars / r.s.rated : 0), csv: r => (r.s.rated ? (r.s.stars / r.s.rated).toFixed(2) : '') },
          { key: 'issues', label: 'بلاغات', num: true, cell: r => (r.s.issues ? U.badge(n(r.s.issues), 'warn') : '<span class="muted">0</span>'), sort: r => r.s.issues, csv: r => r.s.issues },
          { key: 'duty', label: 'الحالة', cell: r => (r.w.onDuty ? U.badge('على رأس العمل', 'good', 'play') : U.badge('أوقف الإسناد', 'neutral', 'pause')), sort: r => r.w.onDuty, csv: r => (r.w.onDuty ? 'on' : 'off') },
        ],
      });

      const rules = [
        ['«انطلقت» قبل الموعد بـ', F.count(R.setOffBeforeMin / 60, F.W.hour), 'WorkRules.setOffBefore', 'لمن يتوجه بنفسه. من يوصله سائق المنشأة لا خطوة «انطلقت» عنده.'],
        ['«وصلت» تتاح قبل الموعد بـ', F.count(R.arriveBeforeMin / 60, F.W.hour), 'WorkRules.arriveBefore', ''],
        ['صور قبل العمل / بعده (الأدنى)', `${bidi(R.photosBefore)} / ${bidi(R.photosAfter)}`, 'WorkRules.photosBefore / photosAfter', `بحد أقصى ${bidi(R.maxPhotos)} لكل مرحلة، من الكاميرا فقط.`],
        ['«العميل غير موجود» بعد', `${F.count(R.noShowWaitMin, F.W.minute)} ومكالمة ${R.noShowCalls === 1 ? 'واحدة' : bidi(R.noShowCalls)}`, 'WorkRules.noShowWait / noShowCalls', 'يغلق المهمة كمتعذّرة.'],
        ['خيارات «سأتأخر»', R.lateSteps.map(x => bidi(x)).join('، ') + ' دقيقة', 'WorkRules.lateSteps', ''],
        ['سقف سعر العمل الإضافي', money(R.extraMax), 'WorkRules.extraMax', `المدد: ${R.extraMinutes.map(x => bidi(x)).join('، ')} دقيقة.`],
        ['المحادثة تبقى مفتوحة بعد المهمة', F.count(R.chatAfterH, F.W.hour), 'WorkRules.chatAfter', 'تمنع إرسال الأرقام والحسابات والآيبان.'],
        ['نافذة شكوى العميل', F.count(R.complaintWindowH, F.W.hour), 'WorkRules.complaintWindow', 'تُذكر عند الإغلاق وفي المساعدة.'],
      ];

      const html = `
        ${U.phead(db, 'العمال', 'من ينفذ الزيارات: فرق المنشآت كما تسجلها، ونتائج كل عامل في المدى.')}
        ${U.source('العامل لا يسجّل نفسه: المنشأة تسجله في لوحة المزود، ويدخل تطبيقه برقم جواله ورمز تحقق. عاملا «منشأة تجريبية» وأسبوعهما من تطبيق العامل كما هو؛ بقية الفرق تجريبية بأسماء مثل أوراقهم. الأرقام تحسب المهام التي حلّ موعدها في المدى.')}
        ${tiles}
        <div class="grid g2 section">
          ${U.viz({ title: 'التأخر عن بداية الموعد', sub: 'المهام التي وصل فيها العامل، في المدى.', chart: Ch.dist(buckets, { color: 's1' }), table: { cols: ['التأخر', 'المهام'], rows: buckets.map(([a, b]) => [a, n(b)]) } })}
          ${U.card(`<table class="lines">${rules.map(([k, v, key, note]) => `<tr><td>${h(k)}<div class="config-key">${h(key)}</div>${note ? `<div class="muted small">${h(note)}</div>` : ''}</td><td>${v}</td></tr>`).join('')}</table>`, { title: 'قواعد تطبيق العامل', sub: 'lib/app/config.dart في تطبيق العامل.', right: U.real() })}
        </div>
        ${U.section('كل العمال', '<div id="t"></div>', 'اضغط العامل لملفه ومهامه، ولإيقاف الإسناد الآلي له أو إعادته.')}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
