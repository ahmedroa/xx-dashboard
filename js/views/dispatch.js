// الإسناد اليوم: who is where today, hour by hour, and the visits nobody has yet.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, L = XD.L;
  const { h, hb, bidi, n, H, DAY } = F;
  const FROM = 6, TO = 24;
  const pos = (t, d0) => ((t - d0) / H - FROM) / (TO - FROM) * 100;
  const cls = s => ({ completed: 'done', onTheWay: 'live', arrived: 'live', working: 'live', assigned: 'next', failed: 'fail', cancelled: 'cancel' }[s]);
  let fProv = '', fCity = '';

  XD.views.add('dispatch', {
    title: 'الإسناد اليوم', icon: 'dispatch', group: 'التشغيل',
    count: db => db.orders.filter(o => o.slot.start >= db.today0 && o.slot.start < db.today0 + DAY && !o.workerId && o.status !== 'cancelled').length,
    render(ctx, arg) {
      const db = ctx.db;
      const tomorrow = arg === 'tomorrow';
      const d0 = db.today0 + (tomorrow ? DAY : 0);
      const wd = new Date(d0).getUTCDay();
      const dayJobs = db.jobs.filter(j => j.start >= d0 && j.start < d0 + DAY);
      const dayOrders = db.orders.filter(o => o.slot.start >= d0 && o.slot.start < d0 + DAY);
      const unassigned = dayOrders.filter(o => !o.workerId && o.status !== 'cancelled').sort((a, b) => a.slot.start - b.slot.start);

      const byW = {};
      for (const j of dayJobs) (byW[j.workerId] = byW[j.workerId] || []).push(j);
      let ws = db.workers.filter(w => byW[w.id] || (w.onDuty && !w.offDays.includes(wd) && w.source === 'worker-app'));
      if (fProv) ws = ws.filter(w => w.provider === fProv);
      if (fCity) ws = ws.filter(w => w.city === fCity);
      ws.sort((a, b) => (b.source === 'worker-app') - (a.source === 'worker-app') || db.providerName(a.provider).localeCompare(db.providerName(b.provider), 'ar') || a.name.localeCompare(b.name));

      const nowPos = !tomorrow ? pos(db.now, d0) : null;
      const board = ws.length ? `<div class="board">
        <div class="board-axis"><span></span><div>${Array.from({ length: (TO - FROM) / 2 - 1 }, (_, i) => FROM + 2 + i * 2).map(hr => `<span style="left:${pos(d0 + hr * H, d0)}%">${h(F.hourLabel(hr % 24))}</span>`).join('')}</div></div>
        ${ws.map(w => {
          const jobs = (byW[w.id] || []).sort((a, b) => a.start - b.start);
          const off = w.offDays.includes(wd);
          return `<div class="board-row"><div class="board-who" data-go="@worker:${w.id}" style="cursor:pointer"><b>${h(w.name)}${w.source === 'worker-app' ? ' ' + U.real('تطبيق العامل') : ''}</b><span>${h(db.providerName(w.provider))} · ${h(w.city)}${off ? ' · إجازته' : ''}${w.onDuty ? '' : ' · أوقف الإسناد'}</span></div>
            <div class="board-track">${off ? '' : `<div class="shift" style="left:${Math.max(0, pos(d0 + w.shiftStart * H, d0))}%;width:${Math.min(100, pos(d0 + w.shiftEnd * H, d0)) - Math.max(0, pos(d0 + w.shiftStart * H, d0))}%"></div>`}
              ${jobs.map(j => { const l = Math.max(0, pos(j.start, d0)), r = Math.min(100, pos(j.end, d0)); return `<div class="board-job ${cls(j.status)}" style="left:${l}%;width:${Math.max(1.5, r - l)}%" data-go="@job:${h(j.id)}" data-tip="${h(`${F.clock(j.start).replace(/[⁦-⁩]/g, '')} · ${j.title} · حي ${j.address.district} · ${L.jobStatus[j.status].ar}`)}">${h(j.title)}</div>`; }).join('')}
              ${nowPos != null && nowPos > 0 && nowPos < 100 ? `<div class="board-now" style="left:${nowPos}%"></div>` : ''}</div></div>`;
        }).join('')}</div>` : U.empty('لا مهام لهذا اليوم بهذا التصفية.');

      // Riyadh's nine districts (the worker app's map), coloured by today's visits.
      const grid = db.real.catalog.districts;
      const cnt = {};
      for (const j of dayJobs) if (j.address.city === 'الرياض') cnt[j.address.district] = (cnt[j.address.district] || 0) + 1;
      const max = Math.max(1, ...grid.flat().map(x => cnt[x] || 0));
      const covered = d => db.workers.filter(w => w.onDuty && w.city === 'الرياض' && w.areas.includes(d)).length;
      const map = `<div class="district-map">${grid.flat().map(d => { const a = (cnt[d] || 0) / max; return `<div class="${a > 0.55 ? 'dark' : ''}" style="--a:${(0.06 + a * 0.9).toFixed(2)}" data-tip="${h(`حي ${d}: ${cnt[d] || 0} زيارة، ${covered(d)} عامل يغطيه`)}"><span class="small">${h(d)}</span><b>${bidi(n(cnt[d] || 0))}</b><span class="small">${bidi(covered(d))} عامل يغطيه</span></div>`; }).join('')}</div>`;

      const st = s => dayJobs.filter(j => s.includes(j.status)).length;
      const tiles = U.tiles([
        { label: 'زيارات اليوم', icon: 'calendar', value: n(dayJobs.length + unassigned.length) },
        { label: 'انتهت', icon: 'check', value: n(st(['completed'])) },
        { label: 'جارية الآن', icon: 'nav', value: n(st(['onTheWay', 'arrived', 'working'])) },
        { label: 'قادمة مسندة', icon: 'assign', value: n(st(['assigned'])) },
        { label: 'بلا عامل', icon: 'alert', value: n(unassigned.length), tone: unassigned.length ? 'bad' : '' },
        { label: 'متعذرة أو ملغاة', icon: 'ban', value: n(st(['failed', 'cancelled'])) },
      ], 'g3');

      const provs = [...new Set(db.workers.map(w => w.provider))].map(id => [id, db.providerName(id)]).sort((a, b) => a[1].localeCompare(b[1], 'ar'));
      const html = `
        ${U.head('الإسناد', `${tomorrow ? 'غداً' : 'اليوم'}، ${h(F.weekday(d0))} ${h(F.day(d0))}: كل عامل في سطر، وكل مهمة في وقتها. الخط الأحمر هو الآن.`, `<div class="chips" role="group" aria-label="اليوم"><a class="chip${tomorrow ? '' : ' on'}" href="#dispatch">اليوم</a><a class="chip${tomorrow ? ' on' : ''}" href="#dispatch/tomorrow">غداً</a></div>`)}
        ${U.source('المهام بحالات تطبيق العامل (JobStatus). عاملا تطبيق العامل وأسبوعهما حقيقيان من التطبيق؛ بقية الفرق تجريبية. الإسناد هنا يدوي؛ الإسناد الآلي بالمناطق يحتاج الخادم.')}
        ${tiles}
        ${unassigned.length ? U.section('بلا عامل', U.card(`<div class="list">${unassigned.map(o => `<div class="list-row click" data-go="@order:${o.id}" tabindex="0" role="button">${U.thumb(db.svc[o.serviceId].photo)}<div class="grow"><b>${F.clock(o.slot.start)} · ${h(db.svc[o.serviceId].ar)}</b><span>${h(db.providerName(o.providerId))} · حي ${h(o.address.district)}، ${h(o.address.city)} · ${hb(o.number)}</span></div>${U.status(L.orderStatus, o.status)}${U.btn('أسند', '', 'primary', 'assign')}</div>`).join('')}</div>`), 'افتح الطلب واختر من فريق المزود، وعمال المدينة نفسها أولاً.') : ''}
        ${U.section('اللوحة', U.card(`<div class="table-tools" style="margin-bottom:12px"><label class="select"><select id="fp"><option value="">كل المزودين</option>${provs.map(([id, nm]) => `<option value="${h(id)}"${id === fProv ? ' selected' : ''}>${h(nm)}</option>`).join('')}</select></label><label class="select"><select id="fc"><option value="">كل المدن</option>${db.CITIES.map(c => `<option${c.ar === fCity ? ' selected' : ''}>${h(c.ar)}</option>`).join('')}</select></label><span class="muted small">${F.count(ws.length, F.W.worker)}</span></div>
          <div class="legend" style="margin-bottom:8px"><span><i class="sw" style="background:#57534E"></i>انتهت</span><span><i class="sw" style="background:var(--primary)"></i>جارية</span><span><i class="sw" style="background:var(--info-ink)"></i>قادمة</span><span><i class="sw" style="background:var(--bad-ink)"></i>متعذرة</span><span><i class="sw" style="background:var(--neutral)"></i>ملغاة</span><span><i class="sw" style="background:var(--bg);box-shadow:inset 0 0 0 1px var(--line)"></i>ساعات عمله</span></div>${board}`), 'اضغط المهمة لتفتحها كما يراها العامل، واسم العامل لملفه.')}
        ${U.section('أحياء الرياض', U.card(map, { sub: 'الأحياء التسعة نفسها التي يلوّنها تطبيق العامل في «مناطقك» (CatalogRepository.districts). الرقم زيارات اليوم.' }))}`;
      return U.mount(html, ctx, node => {
        node.querySelector('#fp').addEventListener('change', e => { fProv = e.target.value; ctx.rerender(); });
        node.querySelector('#fc').addEventListener('change', e => { fCity = e.target.value; ctx.rerender(); });
      });
    },
  });
})();
