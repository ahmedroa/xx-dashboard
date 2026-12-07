// One thing in full, in the side drawer: an order, a customer, a worker, a job, a provider,
// a service, a ticket. Any page opens them with XD.open.kind(id) or data-go="@kind:id".
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, L = XD.L;
  const { h, hb, bidi, money, n, when, ago, dur, dash } = F;
  const db = () => XD.ctx.db;
  const after = () => { XD.ctx.rerender(); };

  const go = (kind, id, label) => `<a class="row-link" href="javascript:void 0" data-go="@${kind}:${h(id)}">${label}</a>`;
  const actorCls = by => `c-${by}`;

  function orderEventText(e) {
    switch (e.kind) {
      case 'status': return `الحالة: «${h(L.orderStatus[e.status] ? L.orderStatus[e.status].ar : e.status)}»`;
      case 'rescheduled': return `نقل الموعد من ${when(e.from)} إلى ${when(e.to)}`;
      case 'assigned': return `أُسند إلى ${hb(e.note)}`;
      case 'paid': return `دُفع ${money(e.amount)}`;
      case 'refunded': return `استُرد ${money(e.amount)}`;
      case 'cancelled': return `أُلغي: ${h(L.cancelReason[e.note] || e.note || '')}`;
      case 'extraAsked': return `طلب عملاً إضافياً: ${h(e.note)} بـ${money(e.amount)}`;
      case 'extraApproved': return `وافق على «${h(e.note)}» ودفع ${money(e.amount)}`;
      case 'extraDeclined': return `رفض «${h(e.note)}»`;
      case 'photos': return `${F.count(e.amount, F.W.photo)} ${e.note === 'before' ? 'قبل العمل' : 'بعد العمل'}`;
      case 'rated': return `قيّم الزيارة بـ${bidi(e.amount)} من 5`;
      default: return h(L.orderEvent[e.kind] || e.kind);
    }
  }
  function jobEventText(e) {
    switch (e.kind) {
      case 'late': return `أبلغ أنه سيتأخر ${F.count(e.amount, F.W.minute)}`;
      case 'photos': return `صوّر ${F.count(e.amount, F.W.photo)} ${e.note === 'before' ? 'قبل العمل' : 'بعد العمل'}`;
      case 'issue': return `أبلغ: ${h(L.issue[e.note] ? L.issue[e.note].ar : e.note)}`;
      case 'extraAsked': return `طلب عملاً إضافياً: ${h(e.note)}${e.amount ? ' بـ' + money(e.amount) : ''}`;
      case 'reviewed': return `قيّم العميل بـ${bidi(e.amount)} من 5`;
      default: return h(L.jobEvent[e.kind] || e.kind);
    }
  }
  function timeline(events, text) {
    const list = events.slice().sort((a, b) => a.at - b.at);
    if (!list.length) return U.empty('لا شيء بعد.');
    return `<ol class="timeline">${list.map(e => `<li><span class="dot ${actorCls(e.by)}"></span><div>${text(e)}<div class="who">${h(L.actor[e.by] || e.by)}</div></div><span class="when">${when(e.at, db().now)}</span></li>`).join('')}</ol>`;
  }

  /* ---------- order ---------- */
  function order(id) {
    const d = db(), o = d.orderBy[id];
    if (!o) return U.toast('لا يوجد هذا الطلب', true);
    const c = d.customerBy[o.customerId], s = d.svc[o.serviceId], p = d.prov[o.providerId], w = d.workerBy[o.workerId];
    const open = ['pending', 'confirmed', 'needsAction', 'onTheWay'].includes(o.status);
    const tickets = d.tickets.filter(t => t.orderId === o.id);
    const r = o.review;
    const html = `
      <div class="d-head">${U.thumb(s.photo, s.ar)}<div><h2>${hb(o.number)} ${U.status(L.orderStatus, o.status)}</h2><p class="sub">${h(s.ar)} · ${h(p.ar)} · ${h(d.cat[o.categoryId].ar)}</p></div></div>
      ${U.callout('طلب من التشغيل التجريبي: مبني بقواعد تطبيق العميل وأسعار كتالوجه. ما تغيّره هنا يُحفظ في هذا المتصفح ويظهر في «سجل اللوحة».', 'warn', 'flag')}
      <div class="actions">
        ${o.status === 'pending' ? U.btn('أكّد الطلب', 'data-a="confirm"', 'primary', 'ok') : ''}
        ${open ? U.btn(o.workerId ? 'أعد الإسناد' : 'أسند عاملاً', 'data-a="assign"', o.workerId ? 'secondary' : 'primary', 'assign') : ''}
        ${['pending', 'confirmed'].includes(o.status) ? U.btn('اطلب موعداً جديداً', 'data-a="resched"', 'secondary', 'resched') : ''}
        ${open ? U.btn('ألغِ باسترداد كامل', 'data-a="cancel"', 'ghost', 'circleX') : ''}
        ${o.payment === 'refundPending' ? U.btn('علّم الاسترداد مُرسلاً', 'data-a="refund"', 'primary', 'receipt') : ''}
        ${U.btn('ملاحظة داخلية', 'data-a="note"', 'ghost', 'pencil')}
      </div>
      ${U.card(U.readout([
        ['العميل', c ? go('customer', c.id, h(c.name)) : dash],
        ['الموعد', `${when(o.slot.start, d.now)} <span class="muted">(${F.clock(o.slot.start)}–${F.clock(o.slot.end)})</span>`],
        ['العنوان', `حي ${h(o.address.district)}، ${h(o.address.city)}`],
        ['العامل', w ? go('worker', w.id, hb(w.name)) : '<span class="muted">لم يُسند بعد</span>'],
        ['الدفع', `${h(L.method[o.method].ar)} ${U.status(L.payment, o.payment)}`],
        ['من المحفظة', o.walletPaid ? money(o.walletPaid) : dash],
        ['أُنشئ', when(o.createdAt, d.now)],
        ['المحادثة', `${F.count(o.messages, { one: 'رسالة واحدة', two: 'رسالتان', few: 'رسائل', many: 'رسالة', sing: 'رسالة' })}`],
        o.quoteId && ['من عرض سعر', hb(o.quoteId)],
        o.packageId && ['من باقة', hb(o.packageId)],
        o.arrivedAt && ['الوصول', `${when(o.arrivedAt, d.now)} ${o.delay != null ? (o.delay > 5 ? U.badge(`متأخر ${Math.round(o.delay)} د`, 'warn') : U.badge('في الموعد', 'good')) : ''}`],
        (o.photos.before || o.photos.after) && ['الصور', `قبل ${bidi(o.photos.before)} · بعد ${bidi(o.photos.after)}`],
      ]), { title: 'الطلب' })}
      ${U.card(`<table class="lines">
        ${o.lines.map(l => `<tr><td>${h(l.title)}${l.options.length ? `<span class="sub muted"> · ${h(l.options.join('، '))}</span>` : ''} ${l.qty > 1 ? `× ${bidi(l.qty)}` : ''}</td><td>${money(l.unit * l.qty)}</td></tr>`).join('')}
        ${o.travelFee ? `<tr><td>رسوم الوصول</td><td>${money(o.travelFee)}</td></tr>` : ''}
        ${o.discount ? `<tr class="minus"><td>الخصم ${o.code ? `(${hb(o.code)})` : ''}</td><td>${money(-o.discount)}</td></tr>` : ''}
        ${o.method === 'package' ? `<tr class="minus"><td>من الباقة</td><td>${money(-o.subtotal)}</td></tr>` : ''}
        <tr class="total"><td>الإجمالي <span class="muted small">(يشمل ضريبة 15%: ${money(o.vat)})</span></td><td>${money(o.total)}</td></tr>
        ${o.cancel ? `<tr><td>رسوم الإلغاء المحتجزة</td><td>${money(o.cancel.fee)}</td></tr><tr class="minus"><td>المسترد</td><td>${money(o.cancel.refund)}</td></tr>` : ''}
      </table>`, { title: 'المبلغ', sub: 'الأسعار تشمل الضريبة كما في التطبيق (lib/state/cart.dart): تُعرض ولا تُضاف.' })}
      ${o.extras.length ? U.card(o.extras.map(e => `<div class="list-row"><div class="grow"><b>${h(e.title)}</b><span>${money(e.price)} · ${F.count(e.minutes, F.W.minute)} · ${when(e.at, d.now)}</span></div>${U.status(L.extraState, e.state)}</div>`).join(''), { title: 'العمل الإضافي', sub: 'لا يُنفذ ولا يُدفع قبل موافقة العميل (PRD 7.29).' }) : ''}
      ${o.cancel ? U.card(U.readout([['ألغاه', h(L.actor[o.cancel.by] || o.cancel.by)], ['السبب', h(L.cancelReason[o.cancel.reason] || o.cancel.reason)], ['متى', when(o.cancel.at, d.now)], ['قبل الموعد', o.cancel.at < o.slot.start ? dur(o.slot.start - o.cancel.at) : 'بعد بدايته'], o.cancel.note && ['ملاحظة', h(o.cancel.note)]]), { title: 'الإلغاء' }) : ''}
      ${r ? U.card(`<div class="actions" style="justify-content:space-between;align-items:center"><div>المزود ${U.stars(r.stars)} · الخدمة ${U.stars(r.serviceStars)} ${r.hidden ? U.badge('مخفي', 'neutral', 'eyeOff') : ''}</div>${U.btn(r.hidden ? 'أظهر التقييم' : 'أخفِ التقييم', 'data-a="hide"', 'ghost', r.hidden ? 'eye' : 'eyeOff')}</div>
        <div class="pill-list" style="margin-top:10px">${r.tags.map(t => `<span>${h(L.reviewTag[t].ar)}</span>`).join('')}</div>${r.comment ? `<p style="margin-top:8px">«${h(r.comment)}»</p>` : ''}`, { title: 'التقييم', sub: when(r.at, d.now) }) : ''}
      ${o.notes && o.notes.length ? U.card(o.notes.map(x => `<div class="list-row"><div class="grow"><b>${h(x.text)}</b><span>${when(x.at, d.now)}</span></div></div>`).join(''), { title: 'ملاحظات اللوحة' }) : ''}
      ${tickets.length ? U.card(tickets.map(t => `<div class="list-row click" data-go="@ticket:${t.id}"><div class="grow"><b>${hb(t.number)} · ${h(L.ticketTopic[t.topic])}</b><span>${h(t.body)}</span></div>${U.status(L.ticketStatus, t.status)}</div>`).join(''), { title: 'تذاكر الدعم عن هذا الطلب' }) : ''}
      ${U.card(timeline(o.events, orderEventText), { title: 'سجل الطلب', sub: 'كما يراه العميل في «تفاصيل الطلب» (BR-C09).' })}
      ${o.jobId ? `<p>${go('job', o.jobId, 'افتح المهمة كما يراها العامل ←')}</p>` : ''}`;
    U.drawer(html, body => wireOrder(body, o));
  }
  function wireOrder(body, o) {
    const d = db();
    const redo = () => { order(o.id); XD.ui.closeDrawer(); order(o.id); after(); };
    body.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', async () => {
      const a = b.dataset.a;
      if (a === 'confirm') { XD.act.confirm(d, o.id); U.toast('أكدنا الطلب'); redo(); }
      if (a === 'assign') {
        const team = (d.teams[o.providerId] || []).slice().sort((x, y) => (y.city === o.address.city) - (x.city === o.address.city));
        const dk = F.dayStart(o.slot.start);
        const loadOf = w => d.jobs.filter(j => j.workerId === w.id && F.dayStart(j.start) === dk && j.status !== 'cancelled').length;
        const res = await U.confirm({
          title: `إسناد ${o.number}`, ok: 'أسند',
          body: `العمال المسجلون عند ${h(d.prov[o.providerId].ar)}. الإسناد يصل العامل في تطبيقه مهمةً جديدة.`,
          fields: `<label class="field">العامل<select name="w">${team.map(w => `<option value="${h(w.id)}"${w.id === o.workerId ? ' selected' : ''}>${h(w.name)} · ${h(w.city)} · ${loadOf(w)} مهام ذلك اليوم${w.onDuty ? '' : ' · أوقف الإسناد'}</option>`).join('')}</select></label>`,
        });
        if (res) { XD.act.assign(d, o.id, res.w); U.toast('أسندنا الطلب'); redo(); }
      }
      if (a === 'resched') {
        const ok = await U.confirm({ title: 'طلب موعد جديد', body: 'تصير حالة الطلب «يحتاج إجراء من العميل»، ويختار العميل موعداً آخر أو يلغي باسترداد كامل.', ok: 'اطلب' });
        if (ok) { XD.act.askReschedule(d, o.id); U.toast('طلبنا موعداً جديداً'); redo(); }
      }
      if (a === 'cancel') {
        const res = await U.confirm({ title: `إلغاء ${o.number}`, danger: true, ok: 'ألغِ الطلب', body: `يُلغى الطلب ويُسترد ${money(o.total)} كاملاً بلا رسوم${o.gatewayPaid ? '، ويبقى «الاسترداد لم يُرسل» حتى تعلّمه مُرسلاً' : ''}. لا يمكن التراجع.`, fields: '<label class="field">السبب (يظهر في السجل)<input name="note" maxlength="120" placeholder="مثلاً: لا عامل متاح في الحي"></label>' });
        if (res) { XD.act.cancel(d, o.id, res.note); U.toast('ألغينا الطلب'); redo(); }
      }
      if (a === 'refund') { XD.act.refundSent(d, o.id); U.toast('علّمنا الاسترداد مُرسلاً'); redo(); }
      if (a === 'hide') { XD.act.hideReview(d, o.id, !o.review.hidden); U.toast(o.review.hidden ? 'أخفينا التقييم' : 'أظهرنا التقييم'); redo(); }
      if (a === 'note') {
        const res = await U.confirm({ title: 'ملاحظة داخلية', ok: 'احفظ', body: 'تبقى في اللوحة ولا تصل العميل ولا المزود.', fields: '<label class="field">الملاحظة<textarea name="t" maxlength="300" required></textarea></label>' });
        if (res && res.t.trim()) { XD.act.note(d, o.id, res.t.trim()); U.toast('حفظنا الملاحظة'); redo(); }
      }
    }));
  }

  /* ---------- customer ---------- */
  function customer(id) {
    const d = db(), c = d.customerBy[id];
    if (!c) return;
    const os = c.orderIds.map(x => d.orderBy[x]).filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
    const done = os.filter(o => o.status === 'completed');
    const spent = os.reduce((s, o) => s + o.total - (o.cancel ? o.cancel.refund : 0), 0);
    const entries = d.wallet.filter(e => e.customerId === c.id).sort((a, b) => b.at - a.at);
    const tickets = d.tickets.filter(t => t.customerId === c.id);
    const pk = d.packagesSold.filter(k => k.customerId === c.id);
    const stamps = Object.entries(c.stamps).filter(([, v]) => v > 0);
    const inviter = c.invitedBy && d.customerBy[c.invitedBy];
    const invited = d.customers.filter(x => x.invitedBy === c.id).length;
    const html = `
      <div class="d-head">${U.avatar(c.name)}<div><h2>${h(c.name)}</h2><p class="sub">${hb(c.id)} · ${F.phone(c.phone)} · حي ${h(c.district)}، ${h(c.city)}</p></div></div>
      ${U.tiles([
        { label: 'الطلبات', value: n(os.length), sub: `${n(done.length)} مكتمل` },
        { label: 'صافي ما دفعه', value: money(spent) },
        { label: 'رصيد المحفظة', value: money(d.balance[c.id] || 0) },
        { label: 'آخر نشاط', value: `<span style="font-size:16px">${ago(c.lastActive, d.now)}</span>` },
      ])}
      ${U.card(U.readout([
        ['انضم', when(c.createdAt, d.now)], ['من أين جاء', h(L.source[c.source])], ['لغة التطبيق', c.lang === 'ar' ? 'العربية' : 'English'],
        ['الرسائل التسويقية', c.marketing ? 'موافق' : 'غير موافق'], ['الإشعارات', c.notifyOn ? 'مفعّلة' : 'مغلقة'],
        ['العناوين المحفوظة', n(c.addresses)], ['المركبات المحفوظة', n(c.vehicles)], ['كود دعوته', hb(c.inviteCode)],
        ['دعاه', inviter ? go('customer', inviter.id, h(inviter.name)) : dash], ['دعا', F.count(invited, F.W.customer)],
      ]), { title: 'الحساب' })}
      ${stamps.length ? U.card(`<div class="pill-list">${stamps.map(([pid, v]) => `<span>${h(d.prov[pid].ar)}: ${bidi(v % d.real.catalog.pay.stampsPerReward)}/${bidi(d.real.catalog.pay.stampsPerReward)} · ${bidi(Math.floor(v / d.real.catalog.pay.stampsPerReward))} مكافأة</span>`).join('')}</div>`, { title: 'طوابع الولاء', sub: `طابع لكل طلب مكتمل عند مزود، وكل ${d.real.catalog.pay.stampsPerReward} طوابع = ${money(d.real.catalog.pay.stampReward)} في المحفظة (PayConfig).` }) : ''}
      ${U.card(`<div class="list">${os.slice(0, 12).map(o => `<div class="list-row click" data-go="@order:${o.id}"><div class="grow"><b>${hb(o.number)} · ${h(d.svc[o.serviceId].ar)}</b><span>${h(d.prov[o.providerId].ar)} · ${when(o.slot.start, d.now)}</span></div><span class="num">${money(o.total)}</span>${U.status(L.orderStatus, o.status)}</div>`).join('') || U.empty('لم يطلب بعد.')}</div>${os.length > 12 ? `<p class="muted small">و${bidi(os.length - 12)} طلبات أقدم.</p>` : ''}`, { title: 'طلباته' })}
      ${pk.length ? U.card(pk.map(k => `<div class="list-row"><div class="grow"><b>${h(d.real.catalog.packages.find(x => x.id === k.planId).ar)}</b><span>استخدم ${bidi(k.used.length)} من ${bidi(k.visits)} · تنتهي ${F.day(k.expiresAt)}</span></div><span class="num">${money(k.price)}</span></div>`).join(''), { title: 'باقاته' }) : ''}
      ${U.card(`<div class="list">${entries.slice(0, 10).map(e => `<div class="list-row"><div class="grow"><b>${h(L.walletKind[e.kind])}</b><span>${when(e.at, d.now)}${e.note ? ' · ' + hb(e.note) : ''}</span></div><span class="num" style="color:${e.amount > 0 ? 'var(--good-ink)' : 'inherit'}">${e.amount > 0 ? '+' : ''}${money(e.amount)}</span></div>`).join('') || U.empty('لا حركة في محفظته.')}</div>`, { title: 'المحفظة', sub: `الرصيد الآن ${money(d.balance[c.id] || 0)}` })}
      ${tickets.length ? U.card(tickets.map(t => `<div class="list-row click" data-go="@ticket:${t.id}"><div class="grow"><b>${hb(t.number)} · ${h(L.ticketTopic[t.topic])}</b><span>${when(t.at, d.now)}</span></div>${U.status(L.ticketStatus, t.status)}</div>`).join(''), { title: 'الدعم' }) : ''}`;
    U.drawer(html);
  }

  /* ---------- worker ---------- */
  function worker(id) {
    const d = db(), w = d.workerBy[id];
    if (!w) return;
    const js = d.jobs.filter(j => j.workerId === w.id);
    const st = XD.m.workerStats(d, js)[w.id] || {};
    const upcoming = js.filter(j => j.start >= d.today0 && ['assigned', 'onTheWay', 'arrived', 'working'].includes(j.status)).sort((a, b) => a.start - b.start);
    const past = js.filter(j => !upcoming.includes(j)).sort((a, b) => b.start - a.start);
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const rating = st.rated ? st.stars / st.rated : null;
    const html = `
      <div class="d-head">${U.avatar(w.name)}<div><h2>${h(w.name)} ${w.source === 'worker-app' ? U.real('من تطبيق العامل') : U.demo()}</h2><p class="sub">${h(w.providerName)} · المدير ${h(w.manager)} · ${F.phone(w.phone)}</p></div></div>
      ${w.source === 'worker-app' ? U.callout(`هذا أحد العاملين التجريبيين في تطبيق العامل كما هو: ادخل التطبيق بالرقم ${hb(w.phone.slice(4))} وسترى المهام نفسها. تقييمه في التطبيق ${bidi(w.rating[0])} من ${bidi(w.rating[1])} تقييماً.`, 'good', 'code') : ''}
      <div class="actions">${U.btn(w.onDuty ? 'أوقف الإسناد الآلي' : 'أعد الإسناد الآلي', 'data-a="duty"', w.onDuty ? 'secondary' : 'primary', w.onDuty ? 'pause' : 'play')}</div>
      ${U.tiles([
        { label: 'المهام', value: n(st.jobs || 0), sub: `${n(st.done || 0)} مكتملة · ${n(st.failed || 0)} متعذرة` },
        { label: 'الوصول في الموعد', value: st.arrived ? F.pct(st.onTime, st.arrived) : dash, sub: st.arrived ? `متوسط التأخر ${F.count(Math.round(st.delay / st.arrived), F.W.minute)}` : '' },
        { label: 'تقييم العملاء', value: rating ? U.stars(rating) : dash, sub: st.rated ? F.count(st.rated, F.W.rating) : '' },
        { label: 'بلاغات من الميدان', value: n(st.issues || 0), sub: `إضافي: ${n(st.extrasOk || 0)} قُبل من ${n(st.extras || 0)}` },
      ])}
      ${U.card(U.readout([
        ['الحالة', w.onDuty ? U.badge('على رأس العمل', 'good', 'play') : U.badge('أوقف الإسناد الآلي', 'neutral', 'pause')],
        ['المهنة', h(w.trade || w.skills.map(k => d.cat[k] ? d.cat[k].ar : k).join('، '))],
        ['المدينة', h(w.city)], ['ساعات العمل', `${F.hourLabel(w.shiftStart)} – ${F.hourLabel(w.shiftEnd)}`],
        ['الإجازة', h(w.offDays.map(x => days[x]).join('، '))], ['الوصول', h(L.transport[w.transport])],
        ['يعمل منذ', F.date(w.since)],
      ]) + `<div style="margin-top:12px"><span class="muted small">مناطق الإسناد</span><div class="pill-list" style="margin-top:4px">${w.areas.map(a => `<span>${h(a)}</span>`).join('')}</div></div>`, { title: 'الملف', sub: 'تسجله المنشأة في لوحة المزود، ولا يغيّره العامل من تطبيقه (WorkerProfile).' })}
      ${U.card(upcoming.map(jobRow).join('') || U.empty('لا مهام قادمة.'), { title: 'اليوم والقادم' })}
      ${U.card(past.slice(0, 12).map(jobRow).join('') || U.empty('لا مهام سابقة.'), { title: 'السابقة' })}`;
    U.drawer(html, body => {
      body.querySelector('[data-a="duty"]').addEventListener('click', () => { XD.act.duty(d, w.id, !w.onDuty); U.toast(w.onDuty ? 'عاد الإسناد الآلي' : 'أوقفنا الإسناد الآلي'); XD.ui.closeDrawer(); worker(w.id); after(); });
    });
  }
  function jobRow(j) {
    const d = db();
    return `<div class="list-row click" data-go="@job:${h(j.id)}">${U.thumb(j.photo)}<div class="grow"><b>${h(j.title)} · ${hb(j.number)}</b><span>${when(j.start, d.now)} · حي ${h(j.address.district)} · ${h(j.customer)}</span></div>${U.status(L.jobStatus, j.status)}</div>`;
  }

  /* ---------- job (the worker's view) ---------- */
  function job(id) {
    const d = db(), j = d.jobBy[id];
    if (!j) return;
    const w = d.workerBy[j.workerId];
    const html = `
      <img class="d-photo" src="${h(j.photo)}" alt="">
      <div class="d-head"><div><h2>${h(j.title)} ${U.status(L.jobStatus, j.status)}</h2><p class="sub">${hb(j.number)} · ${w ? go('worker', w.id, hb(w.name)) : dash} · ${j.source === 'worker-app' ? U.real('من تطبيق العامل') : U.demo()}</p></div></div>
      ${U.card(U.readout([
        ['الموعد', `${when(j.start, d.now)} – ${F.clock(j.end)}`], ['العميل', h(j.customer) + ' <span class="muted small">(الاسم الأول وحده)</span>'],
        ['العنوان', `حي ${h(j.address.district)}${j.address.street ? '، ' + h(j.address.street) : ''}${j.address.building ? '، ' + h(j.address.building) : ''}`],
        ['الوصول', h(L.transport[j.transport])], ['مكالمات عبر الرقم الوسيط', n(j.calls)], ['رسائل المحادثة', n(j.messages)],
        ['صور قبل / بعد', `${bidi(j.photos.before)} / ${bidi(j.photos.after)}`],
        j.delay != null && ['التأخر عن الموعد', j.delay > 5 ? U.badge(`${Math.round(j.delay)} دقيقة`, 'warn') : U.badge('في الموعد', 'good')],
        j.cancelReason && ['سبب الإغلاق', h(L.cancelReason[j.cancelReason] || j.cancelReason)],
      ]) + (j.address.directions ? `<p class="muted small" style="margin-top:10px">${h(j.address.directions)}</p>` : ''), { title: 'المهمة', sub: 'يرى العامل الحي والشارع والمبنى، ولا يرى رقم العميل أبداً: الاتصال عبر التطبيق.' })}
      ${(j.items || []).length || (j.answers || []).length || j.note ? U.card(`${(j.items || []).length ? `<div class="pill-list">${j.items.map(x => `<span>${h(x)}</span>`).join('')}</div>` : ''}${(j.answers || []).length ? U.readout(j.answers.map(a => [a.q, a.latin ? hb(a.a) : h(a.a)])) : ''}${j.note ? `<p style="margin-top:10px">«${h(j.note)}»</p>` : ''}`, { title: 'ما حجزه العميل' }) : ''}
      ${j.issue ? U.callout(`<b>${h(L.issue[j.issue.kind].ar)}</b> · ${when(j.issue.at, d.now)}${j.issue.note ? `<br>${h(j.issue.note)}` : ''}${L.issue[j.issue.kind].urgent ? '<br>بلاغ عاجل: يصل المدير فوراً.' : ''}`, L.issue[j.issue.kind].urgent || L.issue[j.issue.kind].ends ? 'bad' : 'warn', 'flag') : ''}
      ${(j.extras || []).length ? U.card(j.extras.map(e => `<div class="list-row"><div class="grow"><b>${h(e.title)}</b><span>${money(e.price)} · ${F.count(e.minutes, F.W.minute)}</span></div>${U.status(L.extraState, e.state)}</div>`).join(''), { title: 'العمل الإضافي' }) : ''}
      ${j.review ? U.card(`${U.stars(j.review.stars)} <div class="pill-list" style="margin-top:8px">${(j.review.tags || []).map(t => `<span>${h(L.reviewTag[t] ? L.reviewTag[t].ar : t)}</span>`).join('')}</div>${j.review.comment ? `<p style="margin-top:8px">«${h(j.review.comment)}»</p>` : ''}`, { title: 'تقييم العميل' }) : ''}
      ${U.card(timeline(j.events, jobEventText), { title: 'سجل المهمة', sub: 'كما يكتبه تطبيق العامل (EventKind).' })}
      ${j.orderId ? `<p>${go('order', j.orderId, 'افتح الطلب كما يراه العميل ←')}</p>` : ''}`;
    U.drawer(html);
  }

  /* ---------- provider ---------- */
  function provider(id) {
    const d = db();
    if (id === d.WORKER_APP) return worker(d.teams[id][0].id);
    const p = d.prov[id];
    if (!p) return;
    const offs = d.real.catalog.offerings.filter(o => o.provider === id).map(o => d.off[o.id]);
    const team = d.teams[id] || [];
    const recent = d.orders.filter(o => o.providerId === id && o.createdAt >= d.today0 - 29 * F.DAY);
    const closed = recent.filter(o => o.status === 'completed' || o.status === 'cancelled');
    const rv = d.orders.filter(o => o.providerId === id && o.review && !o.review.hidden);
    const html = `
      <div class="d-head">${U.avatar(p.ar, p.logo)}<div><h2>${h(p.ar)} <span class="muted" style="font-weight:500;font-size:16px">${hb(p.en || '')}</span></h2><p class="sub">${p.cities.length ? h(p.cities.join('، ')) : 'كل المدن'} · ${F.count(offs.length, F.W.service)}</p></div></div>
      ${U.callout('الاسم جهة سعودية حقيقية لم تنضم بعد (audit §14): السعر والتقييم والرسوم في الكتالوج أمثلة، وأرقام الأداء تحت تشغيل تجريبي. لا يُنشر التطبيق بالاسم قبل اتفاق المزود.', 'warn', 'flag')}
      ${U.card(U.readout([
        ['تقييمه في الكتالوج', p.rating ? `${U.stars(p.rating[0])} <span class="muted small">(${n(p.rating[1])})</span>` : 'بلا تقييم'],
        ['الحد الأدنى للطلب', p.minOrder ? money(p.minOrder) : 'لا يوجد'], ['رسوم الوصول', p.travelFee ? money(p.travelFee) : 'مجاناً'],
        ['تغيير الموعد متاح حتى', `${F.count(p.rescheduleHours, F.W.hour)} قبل الزيارة`], ['رسوم الإلغاء المتأخر', p.lateCancelFee ? money(p.lateCancelFee) : 'لا يوجد'],
        ['أول ساعة يوم الجمعة', F.hourLabel(p.fridayFromHour)],
      ]), { title: 'من الكتالوج', right: U.real() })}
      ${U.tiles([
        { label: 'طلبات آخر 30 يوماً', value: n(recent.length) },
        { label: 'نسبة الإكمال', value: closed.length ? F.pct(closed.filter(o => o.status === 'completed').length, closed.length) : dash },
        { label: 'تقييم العملاء (تجريبي)', value: rv.length ? U.stars(rv.reduce((s, o) => s + o.review.stars, 0) / rv.length) : dash, sub: F.count(rv.length, F.W.rating) },
        { label: 'المبيعات 30 يوماً', value: money(recent.reduce((s, o) => s + o.total, 0), { short: true }) },
      ])}
      ${U.card(offs.map(o => `<div class="list-row click" data-go="@service:${o.service}">${U.thumb(d.svc[o.service].photo)}<div class="grow"><b>${h(d.svc[o.service].ar)}</b><span>من ${money(o.startPrice)}${o.discount ? ` · خصم ${bidi(o.discount + '%')}` : ''}${o.featured ? ' · مميزة' : ''}</span></div>${o.available ? U.badge('متاحة', 'good') : U.badge('موقوفة', 'neutral')}</div>`).join(''), { title: 'خدماته' })}
      ${U.card(team.map(w => `<div class="list-row click" data-go="@worker:${w.id}">${U.avatar(w.name)}<div class="grow"><b>${h(w.name)}</b><span>${h(w.city)} · ${h(w.areas.join('، '))}</span></div>${w.onDuty ? U.badge('على رأس العمل', 'good') : U.badge('موقف', 'neutral')}</div>`).join(''), { title: 'فريقه (تجريبي)', sub: 'العمال يسجلهم المزود في لوحته؛ تطبيق العامل بلا تسجيل حساب.' })}`;
    U.drawer(html);
  }

  /* ---------- service ---------- */
  function service(id) {
    const d = db(), s = d.svc[id];
    if (!s) return;
    const offs = d.real.catalog.offerings.filter(o => o.service === id).map(o => d.off[o.id]);
    const recent = d.orders.filter(o => o.serviceId === id && o.createdAt >= d.today0 - 29 * F.DAY);
    const html = `
      <img class="d-photo" src="${h(s.photo)}" alt="">
      <div class="d-head"><div><h2>${h(s.ar)} <span class="muted" style="font-weight:500;font-size:16px">${hb(s.en || '')}</span></h2><p class="sub">${h(d.cat[s.cat].ar)} ← ${h(d.sub[s.sub].ar)} ${U.real()}</p></div></div>
      ${U.card(`<p>${h(s.desc)}</p>${U.readout([
        ['المدة', s.dur ? F.count(s.dur, F.W.minute) : 'غير محددة'], ['تقييم الخدمة', s.rating ? `${U.stars(s.rating[0])} <span class="muted small">(${n(s.rating[1])})</span>` : 'بلا تقييم'],
        ['الكمية تُعدّ بـ', h(s.qty)], ['كلمات البحث', n(s.kw)], ['صورة خاصة بها', s.ownPhoto ? 'نعم' : 'صورة القسم'], ['طلبات 30 يوماً (تجريبي)', n(recent.length)],
      ])}<div class="grid g2" style="margin-top:12px"><div><b class="small">يشمل</b><ul class="small">${s.inc.map(x => `<li>${h(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div><div><b class="small">لا يشمل</b><ul class="small">${s.exc.map(x => `<li>${h(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div></div>`, { title: 'الخدمة' })}
      ${offs.map(o => U.card(`${o.groups.map(g => `<div class="opt-group"><h4>${h(g.ar)} <span class="muted small">${g.required ? 'إلزامي، خيار واحد' : g.multiple ? 'اختياري، أكثر من خيار' : 'اختياري'}</span></h4><table class="lines">${g.choices.map(c => `<tr><td>${h(c.ar)}${c.available ? '' : ' ' + U.badge('غير متاح', 'neutral')}</td><td>${o.discount ? `<span class="strike">${money(c.price)}</span>` : ''}${money(o.discount ? Math.round(c.price * (100 - o.discount) / 100) : c.price)}</td></tr>`).join('')}</table></div>`).join('')}
        ${o.questions.length ? `<div class="opt-group"><h4>أسئلة المزود</h4><div class="pill-list">${o.questions.map(q => `<span>${h(q.ar)}${q.required ? '' : ' (اختياري)'}</span>`).join('')}</div></div>` : ''}
        <div class="actions" style="margin-top:12px">${U.btn(o.available ? 'أوقف هذا العرض' : 'أتح هذا العرض', `data-o="${o.id}" data-k="available"`, 'secondary', o.available ? 'pause' : 'play')}${U.btn(o.featured ? 'ألغِ التمييز' : 'ميّز في الرئيسية', `data-o="${o.id}" data-k="featured"`, 'ghost', 'star')}</div>`,
        { title: d.prov[o.provider].ar, sub: `يبدأ من ${money(o.startPrice).replace(/<[^>]+>/g, '')}${o.discount ? ` · خصم المزود ${o.discount}%` : ''} · أقصى كمية ${o.maxQty}`, right: `${o.available ? U.badge('متاح', 'good') : U.badge('موقوف', 'neutral')} ${o.featured ? U.badge('مميز', 'brand', 'star') : ''}` })).join('')}`;
    U.drawer(html, body => body.querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => {
      const o = d.off[b.dataset.o], k = b.dataset.k;
      XD.act.offering(d, o.id, { [k]: !o[k] });
      U.toast('حفظنا التغيير');
      XD.ui.closeDrawer(); service(id); after();
    })));
  }

  /* ---------- ticket ---------- */
  function ticket(id) {
    const d = db(), t = d.ticketBy[id];
    if (!t) return;
    const c = d.customerBy[t.customerId];
    const html = `
      <div class="d-head"><div><h2>${hb(t.number)} ${U.status(L.ticketStatus, t.status)} ${t.urgent ? U.badge('عاجل', 'bad', 'alert') : ''}</h2><p class="sub">${h(L.ticketTopic[t.topic])} · ${when(t.at, d.now)}</p></div></div>
      ${U.card(`<p>«${h(t.body)}»</p>${U.readout([
        ['العميل', c ? go('customer', c.id, h(c.name)) : dash], ['الطلب', t.orderId ? go('order', t.orderId, hb(d.orderBy[t.orderId].number)) : 'بلا طلب'],
        ['طلب اتصالاً', t.callWindow ? h(L.callWindow[t.callWindow]) : 'لا'], ['أول رد', t.firstReplyAt ? `بعد ${dur(t.firstReplyAt - t.at)}` : dash],
        ['الحل', t.resolvedAt ? `بعد ${dur(t.resolvedAt - t.at)}` : dash], t.reopened && ['أُعيد فتحها', 'نعم'],
      ])}`, { title: 'الرسالة' })}
      ${U.card(t.notes.map(x => `<div class="list-row"><div class="grow"><b>${h(x.text)}</b><span>${x.by === 'panel' ? 'اللوحة' : 'الدعم'} · ${when(x.at, d.now)}</span></div></div>`).join('') || U.empty('لم يُرد بعد.'), { title: 'الردود' })}
      ${U.card(`<label class="field">رد على العميل<textarea id="reply" maxlength="500" placeholder="اكتب الرد"></textarea></label><div class="actions" style="margin-top:10px">${U.btn('أرسل الرد', 'data-a="reply"', 'primary', 'send')}${t.status !== 'resolved' ? U.btn('علّمها محلولة', 'data-a="resolved"', 'secondary', 'ok') : U.btn('أعد فتحها', 'data-a="open"', 'ghost', 'undo')}</div>`, { title: 'إجراء', sub: 'حالة التذكرة عمود تكتبه اللوحة وحدها؛ التطبيق يحفظ الرسالة وإضافاتها (SupportTicket).' })}`;
    U.drawer(html, body => {
      body.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => {
        const a = b.dataset.a;
        if (a === 'reply') {
          const v = body.querySelector('#reply').value.trim();
          if (!v) return U.toast('اكتب الرد أولاً', true);
          XD.act.ticketReply(d, t.id, v); U.toast('سجّلنا الرد');
        } else { XD.act.ticketStatus(d, t.id, a); U.toast('حدّثنا الحالة'); }
        XD.ui.closeDrawer(); ticket(t.id); after();
      }));
    });
  }

  XD.open = { order, customer, worker, job, provider, service, ticket };
  XD.detail = { timeline, orderEventText, jobEventText, go, jobRow };
})();
