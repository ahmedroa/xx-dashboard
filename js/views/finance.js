// المالية: what came in, what went back, what is owed, and to whom: by stream, method, provider.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, M = XD.m, L = XD.L;
  const { h, bidi, n, money, pct, DAY } = F;
  const KEY = 'xx-dashboard-commission';

  XD.views.add('finance', {
    title: 'المالية', icon: 'money', group: 'عام',
    render(ctx) {
      const db = ctx.db, w = P.windowOf(db), mo = M.money(db, w);
      const C = db.real.catalog;
      const ms = v => money(v, { short: true });
      const d = (x, good = 'up') => P.delta(x.cur, x.prev, { good, fmt: ms });

      const walletOwed = Object.values(db.balance).reduce((s, v) => s + Math.max(0, v), 0);
      const giftsOwed = db.gifts.filter(g => g.status === 'waiting').reduce((s, g) => s + g.amount, 0);
      const pending = db.orders.filter(o => o.payment === 'refundPending');

      const tiles = U.tiles([
        { label: 'إجمالي المبيعات', icon: 'money', value: ms(mo.gross.cur), delta: d(mo.gross), tip: 'الخدمات + الباقات + العمل الإضافي + المتجر، كلٌّ بتاريخه.' },
        { label: 'المسترد', icon: 'undo', value: ms(mo.refunds.cur), delta: d(mo.refunds, 'down'), tip: 'استرداد الطلبات الملغاة (بتاريخ إرساله) ومرتجعات المتجر.' },
        { label: 'الصافي', icon: 'receipt', value: ms(mo.net.cur), delta: d(mo.net) },
        { label: 'الضريبة داخل الصافي', icon: 'percent', value: ms(mo.vat.cur), sub: '15% داخل الأسعار، لا تُضاف فوقها', tip: 'الصافي − الصافي ÷ 1.15. الرقم الضريبي للشركة لم يُدخل بعد (AppConfig.vat).' },
        { label: 'خصومات الأكواد', icon: 'tag', value: ms(mo.discounts.cur), delta: d(mo.discounts, 'none'), go: 'offers' },
        { label: 'رسوم إلغاء محتجزة', icon: 'hourglass', value: ms(mo.fees.cur), sub: 'إلغاء متأخر أو عدم حضور العميل' },
        { label: 'استرداد لم يُرسل', icon: 'alert', value: money(mo.pendingRefunds), sub: F.count(pending.length, F.W.order), tone: pending.length ? 'bad' : '', go: 'orders/refundPending' },
        { label: 'التزامات للعملاء', icon: 'wallet', value: ms(walletOwed + giftsOwed), sub: `محافظ ${ms(walletOwed)} · بطاقات لم تُستخدم ${ms(giftsOwed)}`, go: 'wallet', tip: 'ما في المحافظ الآن، وبطاقات الإهداء المدفوعة ولم تُضف لمحفظة بعد. لا يتبع المدى.' },
      ], 'g4');

      // Streams per day.
      const series = [{ key: 'services', label: 'الخدمات' }, { key: 'packages', label: 'الباقات' }, { key: 'extras', label: 'العمل الإضافي' }, { key: 'store', label: 'المتجر' }];
      const per = {
        services: M.perDay(db, db.orders.filter(o => o.total > 0), o => o.createdAt, o => o.total),
        packages: M.perDay(db, db.packagesSold, k => k.boughtAt, k => k.price),
        extras: M.perDay(db, db.orders.flatMap(o => o.extras.filter(e => e.state === 'approved')), e => e.decidedAt, e => e.price),
        store: M.perDay(db, db.storeOrders.filter(s => s.status !== 'cancelled'), s => s.at, s => s.total),
      };
      const dayList = P.days(db, w);
      const rows = dayList.map(x => { const i = Math.round((x.d0 - db.start0) / DAY); return { d0: x.d0, dim: x.dim, label: F.dayShort(x.d0), values: Object.fromEntries(series.map(s => [s.key, per[s.key][i] || 0])) }; });
      const streams = U.viz({
        title: 'المبيعات كل يوم حسب المصدر', sub: 'قبل الاسترداد. الأيام قبل المدى باهتة.',
        chart: Ch.stacked(rows, series, { fmt: ms }),
        table: { cols: ['اليوم', ...series.map(s => s.label), 'المجموع'], rows: rows.slice().reverse().map(r => [F.day(r.d0), ...series.map(s => money(r.values[s.key])), money(series.reduce((t, s) => t + r.values[s.key], 0))]) },
      });
      const parts = Ch.split([
        { label: 'الخدمات', value: mo.services.cur, cls: 's1' }, { label: 'الباقات', value: mo.packages.cur, cls: 's2' },
        { label: 'العمل الإضافي', value: mo.extras.cur, cls: 's3' }, { label: 'المتجر', value: mo.store.cur, cls: 's4' },
      ], { fmt: ms });

      // By method (value).
      const inW = db.orders.filter(o => P.inW(o.createdAt, w) && o.total > 0);
      const meth = {};
      for (const o of inW) {
        if (o.walletPaid) meth.wallet = (meth.wallet || 0) + o.walletPaid;
        if (o.gatewayPaid) meth[o.method === 'wallet' ? 'mada' : o.method] = (meth[o.method === 'wallet' ? 'mada' : o.method] || 0) + o.gatewayPaid;
      }
      const methItems = Object.entries(meth).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: L.method[k].ar, value: v }));
      const inst = inW.filter(o => o.method === 'tabby' || o.method === 'tamara');

      // By provider and section.
      const byProv = {}, byCat = {};
      for (const o of inW) { byProv[o.providerId] = (byProv[o.providerId] || 0) + o.total; byCat[o.categoryId] = (byCat[o.categoryId] || 0) + o.total; }
      const provItems = Object.entries(byProv).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: db.providerName(id), value: v, go: '@provider:' + id }));
      const catItems = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: db.cat[id].ar, value: v, go: 'catalog/' + id }));

      // Commission: not decided; a what-if.
      let rate = 15;
      try { rate = +localStorage.getItem(KEY) || 15; } catch { /* default */ }
      const base = mo.services.cur + mo.extras.cur - mo.serviceRefunds.cur;
      const sim = r => `<div class="tiles g3"><div class="tile"><div class="tile-top"><span class="tile-label">قاعدة العمولة</span></div><div class="tile-value">${ms(base)}</div><div class="tile-sub">الخدمات + الإضافي − استرداد الخدمات</div></div>
        <div class="tile"><div class="tile-top"><span class="tile-label">حصة المنصة بـ${bidi(r + '%')}</span></div><div class="tile-value">${ms(base * r / 100)}</div><div class="tile-sub">قبل ضريبتها ورسوم بوابة الدفع</div></div>
        <div class="tile"><div class="tile-top"><span class="tile-label">للمزودين</span></div><div class="tile-value">${ms(base * (100 - r) / 100)}</div><div class="tile-sub">تُحوّل بعد اكتمال الزيارة ونافذة الشكوى (24 ساعة)</div></div></div>`;

      // The daily ledger.
      const ledger = dayList.filter(x => !x.dim).map(x => {
        const i = Math.round((x.d0 - db.start0) / DAY);
        const sales = series.reduce((t, s) => t + (per[s.key][i] || 0), 0);
        const ref = db.orders.filter(o => o.cancel && o.cancel.refund > 0 && o.payment !== 'refundPending' && F.dayStart(o.refundedAt || o.cancel.at) === x.d0).reduce((t, o) => t + o.cancel.refund, 0)
          + db.storeOrders.filter(s => s.status === 'returned' && F.dayStart(s.returnAt) === x.d0).reduce((t, s) => t + s.lines.reduce((a, l) => a + l.qty * l.unit, 0) + (s.returnReason !== 'unwanted' ? s.deliveryFee : 0), 0);
        return { d0: x.d0, orders: db.daily[i] ? db.daily[i].orders : 0, sales, ref, net: sales - ref };
      }).reverse();

      const html = `
        ${U.phead(db, 'المالية', 'ما دخل، وما رجع، وما على المنصة للعملاء والمزودين.')}
        ${U.source('كل مبلغ بتاريخه: الطلب بإنشائه، الإضافي بموافقة العميل، الاسترداد بإرساله. الأسعار تشمل الضريبة كما في التطبيق (lib/state/cart.dart). المبالغ تجريبية؛ الشروط (التقسيط، الشحن، الإهداء، الدعوات، الطوابع) من PayConfig حقيقية.')}
        ${tiles}
        <div class="grid g2 section">
          <div class="span2">${streams}</div>
        </div>
        <div class="grid g2 section">
          ${U.card(parts, { title: 'مصادر المبيعات في المدى' })}
          ${U.card(Ch.bars(methItems, { fmt: ms, color: 's6' }) + `<p class="muted small" style="margin-top:10px">التقسيط: ${F.count(inst.length, F.W.order)} بـ${ms(inst.reduce((s, o) => s + o.total, 0))}. تابي ${bidi(C.pay.tabbyParts)} دفعات، تمارا ${bidi(C.pay.tamaraParts)}.</p>`, { title: 'كيف دفعوا', sub: 'قيمة طلبات الخدمة. ما دُفع من المحفظة يُحسب لها وحدها.' })}
        </div>
        <div class="grid g2 section">
          ${U.card(Ch.bars(provItems, { fmt: ms, limit: 10 }), { title: 'المبيعات حسب المزود', sub: 'طلبات الخدمة في المدى. اضغط المزود لتفاصيله.' })}
          ${U.card(Ch.bars(catItems, { fmt: ms, color: 's2' }), { title: 'المبيعات حسب القسم' })}
        </div>
        ${U.section('العمولة: سؤال مفتوح', U.card(`${U.callout('نموذج العمولة ومستحقات المزودين والعامل لم يُقرر بعد (README تطبيق العامل: «مستحقات العامل لم تُعرض لأن الاجتماع لم يحدد نموذجها»). هذا حساب افتراضي لتجربة الأثر، لا رقم معتمد.', 'warn', 'flag')}
          <label class="field" style="max-width:260px;margin:12px 0">نسبة العمولة الافتراضية (%)<input id="rate" type="number" min="0" max="60" step="0.5" value="${h(rate)}" inputmode="decimal"></label><div id="sim">${sim(rate)}</div>`))}
        ${U.section('الدفتر اليومي', '<div id="ledger"></div>', 'أيام المدى. يُنزّل CSV.')}`;
      return U.mount(html, ctx, node => {
        const inp = node.querySelector('#rate');
        inp.addEventListener('input', () => {
          const r = Math.max(0, Math.min(60, +inp.value || 0));
          try { localStorage.setItem(KEY, r); } catch { /* kept for this visit */ }
          node.querySelector('#sim').innerHTML = sim(r);
        });
        node.querySelector('#ledger').replaceWith(U.table({
          rows: ledger, pageSize: 31, csv: { name: 'xx-ledger' },
          cols: [
            { key: 'd', label: 'اليوم', cell: r => `${F.weekday(r.d0)} ${h(F.day(r.d0))}`, sort: r => r.d0, csv: r => F.dayKey(r.d0) },
            { key: 'o', label: 'الطلبات', num: true, cell: r => n(r.orders), sort: r => r.orders, csv: r => r.orders },
            { key: 's', label: 'المبيعات', num: true, cell: r => money(r.sales), sort: r => r.sales, csv: r => (r.sales / 100).toFixed(2) },
            { key: 'r', label: 'المسترد', num: true, cell: r => (r.ref ? money(-r.ref) : F.dash), sort: r => r.ref, csv: r => (r.ref / 100).toFixed(2) },
            { key: 'n', label: 'الصافي', num: true, cell: r => `<b>${money(r.net)}</b>`, sort: r => r.net, csv: r => (r.net / 100).toFixed(2) },
          ],
        }));
      });
    },
  });
})();
