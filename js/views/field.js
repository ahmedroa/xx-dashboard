// من الميدان: what the worker app sends back: extra work, reports, photos, lateness, calls.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, L = XD.L;
  const { h, hb, bidi, n, pct, money } = F;

  XD.views.add('field', {
    title: 'من الميدان', icon: 'field', group: 'التشغيل',
    count: db => db.orders.filter(o => o.extras.some(e => e.state === 'pending')).length + db.jobs.filter(j => j.issue && j.issue.kind === 'unsafe' && db.now - j.issue.at < 7 * F.DAY).length,
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db);
      const jobsIn = db.jobs.filter(j => P.inW(j.start, w) && j.start <= db.now);
      const extras = db.jobs.flatMap(j => (j.extras || []).map(e => ({ ...e, job: j }))).filter(e => P.inW(e.at, w));
      const decided = extras.filter(e => e.state !== 'pending');
      const ok = extras.filter(e => e.state === 'approved');
      const pendingNow = db.jobs.flatMap(j => (j.extras || []).filter(e => e.state === 'pending').map(e => ({ ...e, job: j })));
      const issues = db.jobs.filter(j => j.issue && P.inW(j.issue.at, w));
      const done = jobsIn.filter(j => j.status === 'completed');
      const photoOk = done.filter(j => j.photos.before >= 1 && j.photos.after >= 1).length;
      const lateSaid = jobsIn.filter(j => j.events.some(e => e.kind === 'late'));
      const lateReal = jobsIn.filter(j => j.delay > 10);
      const lateWarned = lateReal.filter(j => j.events.some(e => e.kind === 'late')).length;
      const calls = jobsIn.reduce((s, j) => s + (j.calls || 0), 0);

      const tiles = U.tiles([
        { label: 'طلبات عمل إضافي', icon: 'field', value: n(extras.length), sub: `${pct(ok.length, decided.length)} قبلها العميل · ${money(ok.reduce((s, e) => s + e.price, 0))}` },
        { label: 'إضافي ينتظر العميل الآن', icon: 'hourglass', value: n(pendingNow.length), tone: pendingNow.length ? 'warn' : '', tip: 'لا تُغلق المهمة قبل رد العميل.' },
        { label: 'بلاغات العمال', icon: 'flag', value: n(issues.length), sub: `${n(issues.filter(j => L.issue[j.issue.kind].urgent).length)} عاجل`, tone: issues.some(j => L.issue[j.issue.kind].urgent) ? 'bad' : '' },
        { label: 'صور قبل وبعد', icon: 'camera', value: pct(photoOk, done.length), sub: `من ${F.count(done.length, F.W.job)} مكتملة`, tip: 'التطبيق لا يبدأ العمل بلا صورة «قبل» ولا يغلق بلا «بعد»، فالنسبة 100% ما لم يتغير ذلك.' },
        { label: 'أبلغ قبل أن يتأخر', icon: 'timer', value: pct(lateWarned, lateReal.length), sub: `${n(lateReal.length)} تأخروا أكثر من 10 د · ${n(lateSaid.length)} ضغطوا «سأتأخر»`, tip: 'زر «سأتأخر» يرسل للعميل الوقت الجديد.' },
        { label: 'مكالمات عبر الرقم الوسيط', icon: 'phone', value: n(calls), sub: `${bidi(F.n1(jobsIn.length ? calls / jobsIn.length : 0))} لكل مهمة` },
      ], 'g3');

      const kinds = {};
      for (const j of issues) kinds[j.issue.kind] = (kinds[j.issue.kind] || 0) + 1;
      const kindItems = Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: L.issue[k].ar, value: v, cls: L.issue[k].urgent ? 'st-bad' : 's1' }));

      const issueTable = U.table({
        rows: issues, pageSize: 12, sortBy: 'at', csv: { name: 'xx-field-issues' }, onRow: j => XD.open.job(j.id), empty: 'لا بلاغات في هذا المدى.',
        filters: [{ key: 'k', label: 'النوع', options: Object.entries(L.issue).map(([k, v]) => [k, v.ar]), test: (j, v) => j.issue.kind === v }],
        cols: [
          { key: 'at', label: 'متى', cell: j => `<span class="small">${F.when(j.issue.at, db.now)}</span>`, sort: j => j.issue.at, csv: j => new Date(j.issue.at).toISOString() },
          { key: 'kind', label: 'البلاغ', cell: j => U.badge(L.issue[j.issue.kind].ar, L.issue[j.issue.kind].urgent ? 'bad' : L.issue[j.issue.kind].ends ? 'warn' : 'neutral', L.issue[j.issue.kind].urgent ? 'shield' : 'flag'), sort: j => j.issue.kind, csv: j => L.issue[j.issue.kind].ar },
          { key: 'job', label: 'المهمة', cell: j => `<b>${h(j.title)}</b><div class="sub muted small">${hb(j.number)} · حي ${h(j.address.district)}</div>`, csv: j => j.number },
          { key: 'w', label: 'العامل', cell: j => h(db.workerBy[j.workerId] ? db.workerBy[j.workerId].name : ''), csv: j => (db.workerBy[j.workerId] ? db.workerBy[j.workerId].name : '') },
          { key: 'note', label: 'ملاحظته', cell: j => h(j.issue.note || '—'), csv: j => j.issue.note || '' },
        ],
      });
      const extraTable = U.table({
        rows: extras.concat(pendingNow.filter(e => !P.inW(e.at, w))), pageSize: 12, sortBy: 'at', csv: { name: 'xx-extra-work' }, onRow: e => (e.job.orderId ? XD.open.order(e.job.orderId) : XD.open.job(e.job.id)), empty: 'لا عمل إضافي في هذا المدى.',
        filters: [{ key: 's', label: 'الحالة', options: Object.entries(L.extraState).map(([k, v]) => [k, v.ar]), test: (e, v) => e.state === v }],
        cols: [
          { key: 'at', label: 'طلبه', cell: e => `<span class="small">${F.when(e.at, db.now)}</span>`, sort: e => e.at, csv: e => new Date(e.at).toISOString() },
          { key: 't', label: 'العمل', cell: e => `<b>${h(e.title)}</b><div class="sub muted small">${h(e.job.title)} · ${hb(e.job.number)}</div>`, csv: e => e.title },
          { key: 'p', label: 'السعر', num: true, cell: e => money(e.price), sort: e => e.price, csv: e => (e.price / 100).toFixed(2) },
          { key: 'm', label: 'المدة', num: true, cell: e => F.count(e.minutes, F.W.minute), sort: e => e.minutes, csv: e => e.minutes },
          { key: 's', label: 'الحالة', cell: e => U.status(L.extraState, e.state), sort: e => e.state, csv: e => L.extraState[e.state].ar },
        ],
      });

      const html = `
        ${U.phead(db, 'من الميدان', 'ما يرسله تطبيق العامل أثناء الزيارة: العمل الإضافي، والبلاغات، والصور، والتأخر، والمكالمات.')}
        ${U.source('الأنواع والكلمات من تطبيق العامل (IssueKind، EventKind، ExtraState). بلاغ «لا أشعر بالأمان» عاجل يصل المدير فوراً، و«العميل غير موجود» يغلق المهمة كمتعذّرة بعد 15 دقيقة ومكالمة.')}
        ${tiles}
        <div class="grid g2 section">
          ${U.card(Ch.bars(kindItems), { title: 'البلاغات حسب النوع', sub: 'العاجل بلون الخطر.' })}
          ${U.card(Ch.split([
            { label: 'وافق ودفع', value: ok.length, cls: 'st-good' }, { label: 'رفض', value: decided.length - ok.length, cls: 'st-neutral' },
            { label: 'ينتظر', value: extras.filter(e => e.state === 'pending').length, cls: 'st-warn' }]) + `<p class="muted small" style="margin-top:10px">متوسط السعر ${money(extras.length ? extras.reduce((s, e) => s + e.price, 0) / extras.length : 0)}. السقف ${money(db.real.worker.rules.extraMax)}.</p>`, { title: 'رد العملاء على العمل الإضافي', sub: 'العامل يكتب الوصف والسعر والمدة وما يحدث لو رفض؛ العميل يوافق ويدفع من تطبيقه.' })}
        </div>
        ${U.section('البلاغات', '<div id="ti"></div>')}
        ${U.section('العمل الإضافي', '<div id="te"></div>', 'يشمل ما ينتظر الرد الآن ولو طُلب قبل المدى.')}`;
      return U.mount(html, ctx, node => { node.querySelector('#ti').replaceWith(issueTable); node.querySelector('#te').replaceWith(extraTable); });
    },
  });
})();
