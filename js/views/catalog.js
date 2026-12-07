// الأقسام والخدمات: the customer app's catalogue as it is: sections, services, prices, photos,
// and what in it needs attention before launch.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, P = XD.period, Ch = XD.charts;
  const { h, hb, bidi, n, money, pct } = F;

  XD.views.add('catalog', {
    title: 'الأقسام والخدمات', icon: 'catalog', group: 'الكتالوج والمال',
    render(ctx, arg) {
      const db = ctx.db, C = db.real.catalog, w = P.windowOf(db);
      const cat = db.cat[arg] ? arg : '';
      const offsOf = s => C.offerings.filter(o => o.service === s.id).map(o => db.off[o.id]);
      const orders = {};
      for (const o of db.orders) if (P.inW(o.createdAt, w)) orders[o.serviceId] = (orders[o.serviceId] || 0) + 1;

      const chips = `<div class="chips" role="group" aria-label="القسم"><a class="chip${cat ? '' : ' on'}" href="#catalog">الكل · ${bidi(C.services.length)}</a>${C.categories.map(c => `<a class="chip${cat === c.id ? ' on' : ''}" href="#catalog/${c.id}">${h(c.ar)} · ${bidi(C.services.filter(s => s.cat === c.id).length)}</a>`).join('')}</div>`;
      const list = C.services.filter(s => !cat || s.cat === cat);
      const subs = C.subcategories.filter(s => !cat || s.cat === cat);
      const grid = subs.map(sb => {
        const ss = list.filter(s => s.sub === sb.id);
        if (!ss.length) return '';
        return `<h3 style="margin:22px 0 10px;font-size:15px">${h(db.cat[sb.cat].ar)} ← ${h(sb.ar)} <span class="muted small">${bidi(ss.length)}</span></h3><div class="svc-grid">${ss.map(s => {
          const offs = offsOf(s);
          const from = Math.min(...offs.map(o => o.startPrice).filter(x => x > 0));
          const off = offs.filter(o => !o.available).length;
          return `<div class="svc-card" data-go="@service:${s.id}" tabindex="0" role="button"><img src="${h(s.photo)}" alt="" loading="lazy"><div class="body"><b>${h(s.ar)}</b><span>${F.count(offs.length, F.W.provider)} · ${isFinite(from) ? 'من ' + money(from) : 'السعر بعد المعاينة'}</span><span>${s.rating ? `${U.stars(s.rating[0])} (${bidi(n(s.rating[1]))})` : 'بلا تقييم'} · ${bidi(n(orders[s.id] || 0))} طلباً في المدى</span>${off ? `<span>${U.badge(`${off} موقوف`, 'neutral')}</span>` : ''}</div></div>`;
        }).join('')}</div>`;
      }).join('');

      // Health of the catalogue.
      const noOwn = C.services.filter(s => !s.ownPhoto).length;
      const noRating = C.services.filter(s => !s.rating).length;
      const oneProv = C.services.filter(s => offsOf(s).length === 1).length;
      const offNow = Object.values(db.off).filter(o => !o.available).length;
      const choicesOff = C.offerings.reduce((s, o) => s + o.groups.reduce((a, g) => a + g.choices.filter(c => !c.available).length, 0), 0);
      const disc = C.offerings.filter(o => o.discount).length;
      const noDur = C.services.filter(s => !s.dur).length;
      const withQ = C.offerings.filter(o => o.questions.length).length;
      const health = `<ul class="check-list">
        <li class="${noOwn ? 'part' : 'ok'}">${XD.icon(noOwn ? 'warn' : 'ok', 18)}<div>${bidi(n(C.services.length - noOwn))} خدمة بصورة خاصة بها، و${bidi(n(noOwn))} بصورة قسمها<small>audit §15: صور مرخصة لكل خدمة؛ البقية تأخذ صورة القسم.</small></div></li>
        <li class="${oneProv ? 'part' : 'ok'}">${XD.icon(oneProv ? 'warn' : 'ok', 18)}<div>${bidi(n(oneProv))} خدمة عند مزود واحد فقط<small>العميل لا يقارن فيها، وأي توقف للمزود يخفي الخدمة.</small></div></li>
        <li class="${noRating ? 'part' : 'ok'}">${XD.icon(noRating ? 'warn' : 'ok', 18)}<div>${bidi(n(noRating))} خدمة بلا تقييم<small>التقييمات في الكتالوج أمثلة؛ الحقيقية تأتي من طلبات التطبيق.</small></div></li>
        <li class="${offNow ? 'part' : 'ok'}">${XD.icon(offNow ? 'pause' : 'ok', 18)}<div>${bidi(n(offNow))} عرض موقوف، و${bidi(n(choicesOff))} خيار غير متاح داخل العروض</div></li>
        <li class="ok">${XD.icon('tag', 18)}<div>${bidi(n(disc))} عرضاً عليه خصم من المزود<small>الكود لا يُجمع مع خصم المزود (stacks = false) حتى يُقرَّر غير ذلك لكل حملة.</small></div></li>
        <li class="ok">${XD.icon('quote', 18)}<div>${bidi(n(withQ))} عرضاً يسأل العميل أسئلة قبل الحجز<small>مثل رقم اللوحة ونوع المكيف (questions_sheet).</small></div></li>
        <li class="${noDur ? 'part' : 'ok'}">${XD.icon(noDur ? 'warn' : 'ok', 18)}<div>${bidi(n(noDur))} خدمة بلا مدة محددة<small>تحتاج مدة ليُحسب جدول العامل؛ اللوحة تفترض 90 دقيقة.</small></div></li>
      </ul>`;

      const byCat = C.categories.map(c => ({ label: c.ar, value: C.services.filter(s => s.cat === c.id).length, go: 'catalog/' + c.id, sub: `${bidi(C.subcategories.filter(s => s.cat === c.id).length)} فرعية · ${F.count(new Set(C.offerings.filter(o => db.svc[o.service].cat === c.id).map(o => o.provider)).size, F.W.provider)}` }));

      const html = `
        ${U.head('الأقسام والخدمات', 'كتالوج تطبيق العميل كما هو: كل قسم وخدمة وصورة وسعر. اضغط الخدمة لخياراتها وأسعار كل مزود، ولإيقاف عرض أو تمييزه.', XD.period.chips(), U.real())}
        <p class="range-line">${XD.period.rangeLine(w, db)} (عدد الطلبات على كل بطاقة)</p>
        ${U.source('lib/data/sample_catalog.dart وcatalog_more.dart عبر CatalogRepository، مصدّرة بـ tool/export_customer_test.dart. الأسعار بالهللة كما في التطبيق وتشمل الضريبة. الأسماء والأسعار أمثلة حتى يتفق كل مزود (audit §14).')}
        ${U.tiles([
          { label: 'الأقسام', icon: 'layers', value: n(C.categories.length), sub: `${n(C.subcategories.length)} قسماً فرعياً` },
          { label: 'الخدمات', icon: 'catalog', value: n(C.services.length) },
          { label: 'العروض', icon: 'tag', value: n(C.offerings.length), sub: 'خدمة × مزود' },
          { label: 'الخيارات', icon: 'checks', value: n(C.offerings.reduce((s, o) => s + o.groups.reduce((a, g) => a + g.choices.length, 0), 0)), sub: 'كل خيار بسعره' },
        ], 'g4')}
        <div class="grid g2 section">
          ${U.card(Ch.bars(byCat, { showPct: false }), { title: 'الخدمات في كل قسم' })}
          ${U.card(health, { title: 'صحة الكتالوج قبل الإطلاق' })}
        </div>
        <div class="section">${chips}${grid}</div>`;
      return U.mount(html, ctx);
    },
  });
})();
