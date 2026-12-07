// المحفظة والهدايا: balances, every wallet movement, bank transfers to approve, gift cards, invites.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts, L = XD.L;
  const { h, hb, bidi, n, money, pct } = F;

  XD.views.add('wallet', {
    title: 'المحفظة والهدايا', icon: 'wallet', group: 'الكتالوج والمال',
    count: db => db.withdrawals.filter(x => x.state === 'review').length,
    render(ctx) {
      const db = ctx.db, C = db.real.catalog, w = P.windowOf(db), pay = C.pay;
      const holders = Object.entries(db.balance).filter(([, v]) => v > 0);
      const total = holders.reduce((s, [, v]) => s + v, 0);
      const ent = db.wallet.filter(e => P.inW(e.at, w));
      const kinds = {};
      for (const e of ent) { const x = (kinds[e.kind] = kinds[e.kind] || { n: 0, v: 0 }); x.n++; x.v += e.amount; }
      const inflow = ent.filter(e => e.amount > 0).reduce((s, e) => s + e.amount, 0);
      const outflow = -ent.filter(e => e.amount < 0).reduce((s, e) => s + e.amount, 0);
      const review = db.withdrawals.filter(x => x.state === 'review');
      const giftsIn = db.gifts.filter(g => P.inW(g.boughtAt, w));
      const giftsWaiting = db.gifts.filter(g => g.status === 'waiting');

      const wd = U.table({
        rows: db.withdrawals.filter(x => P.inW(x.at, w) || x.state === 'review'), pageSize: 12, sortBy: 'at', csv: { name: 'xx-withdrawals' }, empty: 'لا تحويلات.',
        onRow: x => XD.open.customer(x.customerId),
        filters: [{ key: 's', label: 'الحالة', options: Object.entries(L.withdrawal).map(([k, v]) => [k, v.ar]), test: (x, v) => x.state === v }],
        cols: [
          { key: 'at', label: 'طُلب', cell: x => `<span class="small">${F.when(x.at, db.now)}</span>`, sort: x => x.at, csv: x => new Date(x.at).toISOString() },
          { key: 'c', label: 'العميل', cell: x => h(db.customerBy[x.customerId].name), csv: x => db.customerBy[x.customerId].name },
          { key: 'i', label: 'إلى', cell: x => `<span class="config-key">${h(x.iban || '')}</span>`, csv: x => x.iban },
          { key: 'a', label: 'المبلغ', num: true, cell: x => `<b>${money(x.amount)}</b>`, sort: x => x.amount, csv: x => x.amount / 100 },
          { key: 's', label: 'الحالة', cell: x => U.status(L.withdrawal, x.state) + (x.sentAt ? `<div class="sub muted small">${F.when(x.sentAt, db.now)}</div>` : ''), sort: x => x.state, csv: x => L.withdrawal[x.state].ar },
          { key: 'x', label: '', cell: x => (x.state === 'review' ? `<button class="btn primary sm" data-wd="${x.id}">اعتمد التحويل</button>` : '') },
        ],
      });
      wd.addEventListener('click', async e => {
        const b = e.target.closest('[data-wd]');
        if (!b) return;
        const x = db.withdrawals.find(y => y.id === b.dataset.wd);
        const ok = await U.confirm({ title: 'اعتماد التحويل', body: `يُحوَّل ${money(x.amount)} إلى ${h(x.iban)} ويُعلَّم «حُوّل» في محفظة العميل. التحويل الفعلي من البنك؛ اللوحة تسجّل القرار فقط.`, ok: 'اعتمد' });
        if (!ok) return;
        XD.act.withdrawalSent(db, x.id);
        U.toast('اعتمدنا التحويل');
        ctx.rerender();
      });

      const ledger = U.table({
        rows: ent, pageSize: 15, sortBy: 'at', csv: { name: 'xx-wallet' }, onRow: e => XD.open.customer(e.customerId),
        filters: [{ key: 'k', label: 'النوع', options: Object.entries(L.walletKind), test: (e, v) => e.kind === v }],
        cols: [
          { key: 'at', label: 'متى', cell: e => `<span class="small">${F.when(e.at, db.now)}</span>`, sort: e => e.at, csv: e => new Date(e.at).toISOString() },
          { key: 'k', label: 'الحركة', cell: e => h(L.walletKind[e.kind]) + (e.note ? `<div class="sub muted small">${hb(e.note)}</div>` : ''), sort: e => e.kind, csv: e => L.walletKind[e.kind] },
          { key: 'c', label: 'العميل', cell: e => h(db.customerBy[e.customerId].name), csv: e => db.customerBy[e.customerId].name },
          { key: 'a', label: 'المبلغ', num: true, cell: e => `<span style="color:${e.amount > 0 ? 'var(--good-ink)' : 'inherit'}">${e.amount > 0 ? '+' : ''}${money(e.amount)}</span>`, sort: e => e.amount, csv: e => e.amount / 100 },
        ],
      });

      const gifts = U.table({
        rows: db.gifts.filter(g => P.inW(g.boughtAt, w) || g.status === 'waiting'), pageSize: 12, sortBy: 'at', csv: { name: 'xx-gift-cards' },
        onRow: g => XD.open.customer(g.buyerId),
        filters: [{ key: 's', label: 'الحالة', options: Object.entries(L.gift).map(([k, v]) => [k, v.ar]), test: (g, v) => g.status === v }],
        cols: [
          { key: 'at', label: 'اشتُريت', cell: g => `<span class="small">${F.when(g.boughtAt, db.now)}</span>`, sort: g => g.boughtAt, csv: g => new Date(g.boughtAt).toISOString() },
          { key: 'code', label: 'الكود', cell: g => `<span class="config-key">${h(g.code)}</span>`, csv: g => g.code },
          { key: 'b', label: 'من', cell: g => `${h(db.customerBy[g.buyerId].name)}<div class="sub muted small">إلى ${h(g.to)} · بطاقة «${h(g.design)}»</div>`, csv: g => db.customerBy[g.buyerId].name },
          { key: 'a', label: 'القيمة', num: true, cell: g => money(g.amount), sort: g => g.amount, csv: g => g.amount / 100 },
          { key: 's', label: 'الحالة', cell: g => U.status(L.gift, g.status) + (g.redeemedAt ? `<div class="sub muted small">${F.when(g.redeemedAt, db.now)}</div>` : ''), sort: g => g.status, csv: g => L.gift[g.status].ar },
        ],
      });

      const refs = db.wallet.filter(e => e.kind === 'referral' && P.inW(e.at, w));
      const html = `
        ${U.phead(db, 'المحفظة والهدايا', 'رصيد العملاء وحركاته، والتحويل إلى البنك، وبطاقات الإهداء، ومكافآت الدعوة.')}
        ${U.source(`أنواع الحركة من تطبيق العميل (WalletKind)، والشروط من PayConfig: الشحن ${money(pay.topUpMin)}–${money(pay.topUpMax)}، والتحويل للبنك من ${money(pay.withdrawMin)}، والإهداء ${money(pay.giftMin)}–${money(pay.giftMax)} صالح ${bidi(pay.giftValidMonths)} شهراً، والدعوة ${money(pay.referralFriend)} لكل طرف. الرصيد لا يُصرف إلا داخل التطبيق أو بالتحويل لحساب العميل نفسه.`)}
        ${U.tiles([
          { label: 'الرصيد في المحافظ الآن', icon: 'wallet', value: money(total, { short: true }), sub: `عند ${F.count(holders.length, F.W.customer)}` },
          { label: 'دخل المحافظ', icon: 'down', value: money(inflow, { short: true }), sub: 'شحن واسترداد ومكافآت وبطاقات' },
          { label: 'خرج منها', icon: 'up', value: money(outflow, { short: true }), sub: 'دفع طلبات وتحويلات وإهداء' },
          { label: 'تحويلات تنتظر الاعتماد', icon: 'hourglass', value: n(review.length), sub: money(review.reduce((s, x) => s + x.amount, 0)), tone: review.length ? 'warn' : '' },
          { label: 'بطاقات إهداء بيعت', icon: 'gift', value: n(giftsIn.length), sub: `${money(giftsIn.reduce((s, g) => s + g.amount, 0))} · لم تُستخدم بعد: ${money(giftsWaiting.reduce((s, g) => s + g.amount, 0), { short: true })}` },
          { label: 'مكافآت الدعوة', icon: 'userPlus', value: n(refs.length), sub: money(refs.reduce((s, e) => s + e.amount, 0)) },
        ], 'g3')}
        <div class="grid g2 section">
          ${U.card(Ch.bars(Object.entries(kinds).filter(([, x]) => x.v > 0).sort((a, b) => b[1].v - a[1].v).map(([k, x]) => ({ label: L.walletKind[k], value: x.v, sub: `${bidi(n(x.n))} حركة` })), { fmt: v => money(v, { short: true }), color: 's2' }), { title: 'ما دخل المحافظ', sub: 'في المدى، حسب النوع.' })}
          ${U.card(Ch.bars(Object.entries(kinds).filter(([, x]) => x.v < 0).sort((a, b) => a[1].v - b[1].v).map(([k, x]) => ({ label: L.walletKind[k], value: -x.v, sub: `${bidi(n(x.n))} حركة` })), { fmt: v => money(v, { short: true }), color: 's1' }), { title: 'ما خرج منها', sub: 'في المدى، حسب النوع.' })}
        </div>
        ${U.section('التحويل إلى البنك', '<div id="wd"></div>', 'المراجعة قبل التحويل. لا يُحوَّل إلا لآيبان باسم العميل.')}
        ${U.section('بطاقات الإهداء', '<div id="gc"></div>')}
        ${U.section('كل الحركات', '<div id="lg"></div>')}`;
      return U.mount(html, ctx, node => { node.querySelector('#wd').replaceWith(wd); node.querySelector('#gc').replaceWith(gifts); node.querySelector('#lg').replaceWith(ledger); });
    },
  });
})();
