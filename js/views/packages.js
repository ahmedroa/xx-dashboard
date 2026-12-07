// الباقات والولاء: prepaid visit packages and loyalty stamps.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts;
  const { h, hb, bidi, n, money, pct } = F;

  XD.views.add('packages', {
    title: 'الباقات والولاء', icon: 'package', group: 'الكتالوج والمال',
    render(ctx) {
      const db = ctx.db, C = db.real.catalog, w = P.windowOf(db), pay = C.pay;
      const sold = db.packagesSold.filter(k => P.inW(k.boughtAt, w));
      const prevSold = w.all || !w.hasPrev ? null : db.packagesSold.filter(k => P.inPrev(k.boughtAt, w)).length;
      const active = db.packagesSold.filter(k => !k.cancelledAt && k.expiresAt > db.now && k.used.length < k.visits);
      const expiredUnused = db.packagesSold.filter(k => k.expiresAt <= db.now && k.used.length < k.visits);
      const lostVisits = expiredUnused.reduce((s, k) => s + k.visits - k.used.length, 0);
      const owed = active.reduce((s, k) => s + (k.visits - k.used.length) * k.price / k.visits, 0);

      const plans = C.packages.map(pl => {
        const ks = db.packagesSold.filter(k => k.planId === pl.id);
        const o = db.off[pl.offering];
        const used = ks.reduce((s, k) => s + k.used.length, 0), visits = ks.reduce((s, k) => s + k.visits, 0);
        return { pl, o, ks, inW: ks.filter(k => P.inW(k.boughtAt, w)).length, used, visits };
      });
      const planCards = plans.map(x => U.card(`
        <div class="who" style="margin-bottom:10px">${U.thumb(db.svc[x.o.service].photo)}<div><b>${h(x.pl.ar)}</b><span>${h(db.prov[x.o.provider].ar)} · ${h(x.pl.every)}</span></div></div>
        ${U.readout([
          ['السعر', `<b>${money(x.pl.price)}</b> <span class="strike">${money(x.pl.single * x.pl.visits)}</span>`], ['للزيارة', money(x.pl.perVisit)],
          ['يوفر', money(x.pl.saving)], ['صالحة', F.count(x.pl.validDays, F.W.day)],
          ['بيعت في المدى', n(x.inW)], ['استُخدم من زياراتها', pct(x.used, x.visits)],
        ])}`, { right: U.real() })).join('');

      // Loyalty.
      const rewards = db.wallet.filter(e => e.kind === 'loyalty');
      const rewardsIn = rewards.filter(e => P.inW(e.at, w));
      const stampHolders = db.customers.filter(c => Object.values(c.stamps).some(v => v % pay.stampsPerReward > 0));
      const near = db.customers.filter(c => Object.values(c.stamps).some(v => v % pay.stampsPerReward === pay.stampsPerReward - 1));
      const byProv = {};
      for (const e of rewardsIn) byProv[e.note] = (byProv[e.note] || 0) + 1;

      const table = U.table({
        rows: sold, pageSize: 15, sortBy: 'at', csv: { name: 'xx-packages' }, empty: 'لم تُبع باقات في هذا المدى.', onRow: k => XD.open.customer(k.customerId),
        cols: [
          { key: 'at', label: 'اشتُريت', cell: k => `<span class="small">${F.when(k.boughtAt, db.now)}</span>`, sort: k => k.boughtAt, csv: k => new Date(k.boughtAt).toISOString() },
          { key: 'pl', label: 'الباقة', cell: k => `<b>${h(C.packages.find(x => x.id === k.planId).ar)}</b><div class="sub muted small">${hb(k.id)}</div>`, csv: k => k.planId },
          { key: 'c', label: 'العميل', cell: k => h(db.customerBy[k.customerId].name), csv: k => db.customerBy[k.customerId].name },
          { key: 'u', label: 'الاستخدام', cell: k => `<div class="meter"><div class="bar-track"><div class="bar-fill s2" style="width:${k.used.length / k.visits * 100}%"></div></div><span class="small">${bidi(k.used.length)}/${bidi(k.visits)}</span></div>`, sort: k => k.used.length / k.visits, csv: k => `${k.used.length}/${k.visits}` },
          { key: 'e', label: 'تنتهي', cell: k => `<span class="small">${h(F.day(k.expiresAt))}</span>${k.expiresAt <= db.now ? ' ' + U.badge('انتهت', 'neutral') : ''}`, sort: k => k.expiresAt, csv: k => F.dayKey(k.expiresAt) },
          { key: 'p', label: 'السعر', num: true, cell: k => money(k.price), sort: k => k.price, csv: k => k.price / 100 },
        ],
      });

      const html = `
        ${U.phead(db, 'الباقات والولاء', 'زيارات مدفوعة مقدماً بسعر أقل، وطوابع تتحول رصيداً في المحفظة.')}
        ${U.source(`الباقات من تطبيق العميل (packages_screen، PRD 7.24)؛ الطوابع من PayConfig: كل ${bidi(pay.stampsPerReward)} طلبات مكتملة عند مزود = ${money(pay.stampReward)} في المحفظة. تجديد الباقات آلياً يحتاج اتفاق الدفع المتكرر مع مزود الدفع.`)}
        ${U.tiles([
          { label: 'باقات بيعت', icon: 'package', value: n(sold.length), delta: P.delta(sold.length, prevSold), sub: money(sold.reduce((s, k) => s + k.price, 0)) },
          { label: 'باقات فعّالة', icon: 'play', value: n(active.length), sub: `زيارات مدفوعة لم تُستخدم بقيمة ${money(owed, { short: true })}` },
          { label: 'انتهت وفيها زيارات', icon: 'hourglass', value: n(expiredUnused.length), sub: `${F.count(lostVisits, F.W.visit)} لم تُستخدم`, tip: 'سياسة ما يحدث لها (تمديد أو استرداد) قرار تجاري.' },
          { label: 'مكافآت الطوابع', icon: 'stamp', value: n(rewardsIn.length), sub: money(rewardsIn.reduce((s, e) => s + e.amount, 0)) },
          { label: 'يجمعون طوابع الآن', icon: 'users', value: n(stampHolders.length), sub: `${n(near.length)} على بعد طابع واحد` },
          { label: 'توفير الباقة', icon: 'percent', value: bidi(Math.round(pay.packageSaving * 100) + '%'), sub: 'PayConfig.packageSaving' },
        ], 'g3')}
        <div class="grid g3 section">${planCards}</div>
        <div class="grid g2 section">
          <div class="span2">${U.section('الباقات المباعة في المدى', '<div id="t"></div>')}</div>
        </div>
        ${U.card(Ch.bars(Object.entries(byProv).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })), { color: 's4' }), { title: 'مكافآت الطوابع حسب المزود', sub: 'في المدى. الطابع لكل مزود على حدة.' })}`;
      return U.mount(html, ctx, node => node.querySelector('#t').replaceWith(table));
    },
  });
})();
