// الدعم: tickets from «تواصل معنا» and «اطلب اتصالاً», and messages customers reported in chat.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, L = XD.L;
  const { h, hb, bidi, n, pct, dur } = F;
  const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

  XD.views.add('support', {
    title: 'الدعم', icon: 'support', group: 'العملاء',
    count: db => db.tickets.filter(t => t.status === 'new').length + db.reports.filter(r => r.status === 'new').length,
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db);
      const ts = db.tickets.filter(t => P.inW(t.at, w));
      const prevN = w.all || !w.hasPrev ? null : db.tickets.filter(t => P.inPrev(t.at, w)).length;
      const open = db.tickets.filter(t => t.status !== 'resolved');
      const fr = med(ts.filter(t => t.firstReplyAt).map(t => t.firstReplyAt - t.at));
      const frU = med(ts.filter(t => t.urgent && t.firstReplyAt).map(t => t.firstReplyAt - t.at));
      const rs = med(ts.filter(t => t.resolvedAt).map(t => t.resolvedAt - t.at));
      const ordersIn = db.orders.filter(o => P.inW(o.createdAt, w)).length;
      const topics = {};
      for (const t of ts) topics[t.topic] = (topics[t.topic] || 0) + 1;

      const tiles = U.tiles([
        { label: 'تذاكر جديدة بلا رد', icon: 'mail', value: n(db.tickets.filter(t => t.status === 'new').length), tone: 'bad' },
        { label: 'مفتوحة الآن', icon: 'support', value: n(open.length), sub: `${n(open.filter(t => t.urgent).length)} عاجلة` },
        { label: 'تذاكر المدى', icon: 'chat', value: n(ts.length), delta: P.delta(ts.length, prevN, { good: 'down' }), sub: `${bidi(F.n1(ordersIn ? ts.length / ordersIn * 100 : 0))} لكل 100 طلب` },
        { label: 'أول رد بعد', icon: 'clock', value: `<span style="font-size:18px">${fr != null ? dur(fr) : F.dash}</span>`, sub: `الوسيط · العاجلة ${frU != null ? dur(frU) : '—'}` },
        { label: 'الحل بعد', icon: 'check', value: `<span style="font-size:18px">${rs != null ? dur(rs) : F.dash}</span>`, sub: 'الوسيط' },
        { label: 'أُعيد فتحها', icon: 'undo', value: pct(ts.filter(t => t.reopened).length, ts.filter(t => t.resolvedAt).length), sub: 'من المحلولة' },
      ], 'g3');

      const table = U.table({
        rows: db.tickets.filter(t => P.inW(t.at, w) || t.status !== 'resolved'), pageSize: 20, sortBy: 'at', csv: { name: 'xx-tickets' }, onRow: t => XD.open.ticket(t.id),
        search: { placeholder: 'الرقم، النص، العميل', text: t => `${t.number} ${t.body} ${db.customerBy[t.customerId].name}` },
        filters: [
          { key: 's', label: 'الحالة', options: Object.entries(L.ticketStatus).map(([k, v]) => [k, v.ar]), test: (t, v) => t.status === v },
          { key: 't', label: 'الموضوع', options: Object.entries(L.ticketTopic), test: (t, v) => t.topic === v },
          { key: 'u', label: 'النوع', options: [['urgent', 'عاجلة'], ['call', 'طلب اتصالاً'], ['order', 'عن طلب']], test: (t, v) => (v === 'urgent' ? t.urgent : v === 'call' ? !!t.callWindow : !!t.orderId) },
        ],
        cols: [
          { key: 'num', label: 'التذكرة', cell: t => `<b>${hb(t.number)}</b>${t.urgent ? ' ' + U.badge('عاجل', 'bad', 'alert') : ''}`, csv: t => t.number },
          { key: 'at', label: 'وصلت', cell: t => `<span class="small">${F.when(t.at, db.now)}</span>`, sort: t => t.at, csv: t => new Date(t.at).toISOString() },
          { key: 'topic', label: 'الموضوع', cell: t => `<b>${h(L.ticketTopic[t.topic])}</b><div class="sub muted small">${h(F.trim(t.body, 60))}</div>`, sort: t => t.topic, csv: t => L.ticketTopic[t.topic] },
          { key: 'body', label: 'النص', cls: 'hide', cell: () => '', csv: t => t.body },
          { key: 'c', label: 'العميل', cell: t => h(db.customerBy[t.customerId].name), csv: t => db.customerBy[t.customerId].name },
          { key: 'call', label: 'اتصال', cell: t => (t.callWindow ? `<span class="small">${h(L.callWindow[t.callWindow])}</span>` : '<span class="muted">—</span>'), csv: t => (t.callWindow ? L.callWindow[t.callWindow] : '') },
          { key: 'fr', label: 'أول رد', num: true, cell: t => (t.firstReplyAt ? `<span class="small">${dur(t.firstReplyAt - t.at)}</span>` : '<span class="muted">—</span>'), sort: t => (t.firstReplyAt ? t.firstReplyAt - t.at : Infinity), csv: t => (t.firstReplyAt ? Math.round((t.firstReplyAt - t.at) / 60000) : '') },
          { key: 's', label: 'الحالة', cell: t => U.status(L.ticketStatus, t.status), sort: t => ({ new: 0, open: 1, resolved: 2 }[t.status]), csv: t => L.ticketStatus[t.status].ar },
        ],
      });

      const reports = db.reports.slice().sort((a, b) => b.at - a.at);
      const rep = reports.length ? `<div class="list">${reports.slice(0, 12).map(r => `<div class="list-row click" data-go="@order:${r.orderId}" tabindex="0" role="button">${XD.icon('report', 18)}<div class="grow"><b>${h(L.reportReason[r.reason])}</b><span>${h(db.providerName(r.providerId))} · ${hb(db.orderBy[r.orderId].number)} · ${F.when(r.at, db.now)}</span></div>${r.status === 'new' ? U.badge('لم يُراجع', 'warn') : U.badge('رُوجع', 'neutral')}</div>`).join('')}</div>` : U.empty('لا بلاغات.');

      const html = `
        ${U.phead(db, 'الدعم', 'رسائل العملاء من «تواصل معنا»، وطلبات الاتصال، وبلاغات المحادثة.')}
        ${U.source('المواضيع ونوافذ الاتصال من تطبيق العميل (TicketTopic، CallWindow). التطبيق يحفظ الرسالة وإضافاتها فقط؛ حالة التذكرة وزمن الرد عمود هذه اللوحة. ربطها بنظام دعم (CRM) من اعتماديات الخادم.')}
        ${tiles}
        <div class="grid g2 section">
          ${U.card(Ch.bars(Object.entries(topics).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: L.ticketTopic[k], value: v })), { color: 's3' }), { title: 'المواضيع', sub: 'تذاكر المدى.' })}
          ${U.card(rep, { title: 'رسائل أبلغ عنها العملاء', sub: 'من المحادثة مع المزود (ReportReason). أهمها: طلب الدفع خارج التطبيق أو مشاركة الأرقام.' })}
        </div>
        ${U.section('التذاكر', '<div id="t"></div>', 'تذاكر المدى، والمفتوحة كلها أياً كان تاريخها.')}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
