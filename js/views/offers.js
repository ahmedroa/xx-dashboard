// العروض والأكواد: discount codes (the app's and the dashboard's), provider discounts, and what is
// featured on the home screen.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts;
  const { h, hb, bidi, n, money, pct } = F;

  XD.views.add('offers', {
    title: 'العروض والأكواد', icon: 'tag', group: 'الكتالوج والمال',
    render(ctx) {
      const db = ctx.db, C = db.real.catalog, w = P.windowOf(db);
      const inW = db.orders.filter(o => P.inW(o.createdAt, w));
      const use = {};
      for (const o of inW) if (o.code) { const u = (use[o.code] = use[o.code] || { n: 0, off: 0, sales: 0 }); u.n++; u.off += o.discount; u.sales += o.total; }
      const days = db.daily.filter(d => d.d0 >= F.dayStart(w.from) && d.d0 < w.to);
      const rejected = days.reduce((s, d) => s + d.funnel.discount_rejected, 0);
      const withCode = inW.filter(o => o.code).length;

      const codeRows = db.codes.map(c => ({ c, u: use[c.code] || { n: 0, off: 0, sales: 0 } }));
      const codes = U.table({
        rows: codeRows, pageSize: 20, sortBy: 'n', csv: { name: 'xx-codes' },
        cols: [
          { key: 'code', label: 'الكود', cell: r => `<b class="config-key" style="font-size:14px;color:var(--ink)">${h(r.c.code)}</b> ${r.c.source === 'panel' ? U.badge('من اللوحة', 'info') : U.real()}`, sort: r => r.c.code, csv: r => r.c.code },
          { key: 'p', label: 'الخصم', cell: r => `${bidi(r.c.percent + '%')}${r.c.maxOff ? ` <span class="muted small">بحد ${money(r.c.maxOff)}</span>` : ''}`, sort: r => r.c.percent, csv: r => `${r.c.percent}%${r.c.maxOff ? ' max ' + r.c.maxOff / 100 : ''}` },
          { key: 'cat', label: 'على', cell: r => (r.c.cat ? h(db.cat[r.c.cat].ar) : 'كل الأقسام'), csv: r => (r.c.cat ? db.cat[r.c.cat].ar : 'all') },
          { key: 'n', label: 'استُخدم في المدى', num: true, cell: r => n(r.u.n), sort: r => r.u.n, csv: r => r.u.n },
          { key: 'off', label: 'كلّف', num: true, cell: r => money(r.u.off), sort: r => r.u.off, csv: r => (r.u.off / 100).toFixed(2) },
          { key: 'sales', label: 'مبيعات طلباته', num: true, cell: r => money(r.u.sales, { short: true }), sort: r => r.u.sales, csv: r => (r.u.sales / 100).toFixed(2) },
          { key: 's', label: 'الحالة', cell: r => (r.c.expired ? U.badge('منتهٍ', 'neutral') : U.badge('فعّال', 'good')), sort: r => r.c.expired, csv: r => (r.c.expired ? 'expired' : 'active') },
          { key: 'x', label: '', cell: r => `<button class="btn ghost sm" data-code="${h(r.c.code)}">${r.c.expired ? 'أعد تفعيله' : 'أوقفه'}</button>` },
        ],
      });
      codes.addEventListener('click', async e => {
        const b = e.target.closest('[data-code]');
        if (!b) return;
        const c = db.codes.find(x => x.code === b.dataset.code);
        const ok = await U.confirm({ title: c.expired ? `إعادة ${c.code}` : `إيقاف ${c.code}`, body: c.expired ? 'يقبله التطبيق من جديد في السلة.' : 'يرفضه التطبيق في السلة برسالة «الكود منتهٍ». الطلبات التي استخدمته تبقى كما هي.', ok: c.expired ? 'أعده' : 'أوقفه', danger: !c.expired });
        if (!ok) return;
        XD.act.expireCode(db, c.code, !c.expired);
        U.toast('حفظنا التغيير');
        ctx.rerender();
      });

      const disc = C.offerings.filter(o => o.discount).map(o => db.off[o.id]);
      const featured = Object.values(db.off).filter(o => o.featured);
      const offRow = o => `<div class="list-row click" data-go="@service:${o.service}" tabindex="0" role="button">${U.thumb(db.svc[o.service].photo)}<div class="grow"><b>${h(db.svc[o.service].ar)}</b><span>${h(db.prov[o.provider].ar)} · من ${money(o.startPrice)}</span></div>${o.discount ? U.badge(`خصم ${o.discount}%`, 'brand', 'tag') : ''}${o.featured ? U.badge('مميز', 'brand', 'star') : ''}${o.available ? '' : U.badge('موقوف', 'neutral')}</div>`;

      const html = `
        ${U.phead(db, 'العروض والأكواد', 'أكواد الخصم، وخصومات المزودين، وما يظهر مميزاً في رئيسية التطبيق.')}
        ${U.source('الأكواد من تطبيق العميل (XX10، HOME15، OLD20) بقواعده: نسبة بحد أقصى، لقسم أو للكل، ولا يُجمع مع خصم المزود (stacks = false). الكود الجديد هنا يُحفظ في هذا المتصفح حتى يُربط الخادم.')}
        ${U.tiles([
          { label: 'طلبات بكود', icon: 'tag', value: n(withCode), sub: `${pct(withCode, inW.length)} من طلبات المدى` },
          { label: 'كلفة الأكواد', icon: 'money', value: money(inW.reduce((s, o) => s + o.discount, 0), { short: true }) },
          { label: 'كود مرفوض في السلة', icon: 'circleX', value: n(rejected), sub: 'discount_rejected', tip: 'منتهٍ، أو لقسم آخر، أو على عرض عليه خصم المزود.' },
          { label: 'عروض عليها خصم المزود', icon: 'percent', value: n(disc.length), sub: `مميزة في الرئيسية: ${n(featured.length)}` },
        ], 'g4')}
        ${U.section('الأكواد', '<div id="codes"></div>', '', U.btn('كود جديد', 'id="new-code"', 'primary', 'plus'))}
        <div class="grid g2 section">
          ${U.card(`<div class="list">${disc.map(offRow).join('') || U.empty('لا خصومات.')}</div>`, { title: 'خصومات المزودين', sub: 'تظهر بسعر مشطوب في التطبيق.' })}
          ${U.card(`<div class="list">${featured.map(offRow).join('') || U.empty('لا عروض مميزة.')}</div>`, { title: 'المميزة في الرئيسية', sub: 'تُميَّز وتُلغى من صفحة الخدمة (اضغط أي عرض).' })}
        </div>`;
      return U.mount(html, ctx, node => {
        node.querySelector('#codes').replaceWith(codes);
        node.querySelector('#new-code').addEventListener('click', async () => {
          const res = await U.confirm({
            title: 'كود خصم جديد', ok: 'أنشئ',
            body: 'يُطبَّق كما يطبّق التطبيق أكواده: نسبة من مبلغ الخدمات بحد أقصى، ولا يُجمع مع خصم المزود.',
            fields: `<div class="form-grid"><label class="field">الكود<input name="code" required maxlength="16" pattern="[A-Za-z0-9]{3,16}" placeholder="RAMADAN20" style="direction:ltr"></label>
              <label class="field">النسبة %<input name="percent" type="number" min="1" max="90" required value="10"></label>
              <label class="field">أقصى خصم (ر.س، اختياري)<input name="max" type="number" min="0" placeholder="30"></label>
              <label class="field">القسم<select name="cat"><option value="">كل الأقسام</option>${C.categories.map(c => `<option value="${c.id}">${h(c.ar)}</option>`).join('')}</select></label></div>`,
          });
          if (!res) return;
          const code = String(res.code || '').trim().toUpperCase();
          if (!/^[A-Z0-9]{3,16}$/.test(code)) return U.toast('الكود حروف إنجليزية وأرقام، من 3 إلى 16', true);
          if (db.codes.some(c => c.code === code)) return U.toast('هذا الكود موجود', true);
          const percent = Math.round(+res.percent);
          if (!(percent >= 1 && percent <= 90)) return U.toast('النسبة من 1 إلى 90', true);
          XD.act.newCode(db, { code, percent, maxOff: res.max ? Math.round(+res.max * 100) : null, cat: res.cat || null });
          U.toast(`أنشأنا ${code}`);
          ctx.rerender();
        });
      });
    },
  });
})();
