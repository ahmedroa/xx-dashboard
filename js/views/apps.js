// خريطة التطبيقين وتحليلهما: every screen of both apps and the page here that runs it, what is
// real and what is demo, what is not built, what waits for a decision, and how far from launch.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f;
  const { h, hb, bidi, n, money } = F;

  const CUSTOMER = {
    onboarding: ['البداية واللغة وصفحات التعريف', 'customers'], auth: ['الدخول برقم الجوال ورمز التحقق، والتسجيل', 'customers'],
    guide: ['الجولة الأولى في التطبيق', 'analytics'], home: ['الرئيسية: الأقسام والمميز والعروض', 'offers'],
    category: ['صفحة القسم وكل الأقسام', 'catalog'], service: ['صفحة الخدمة وخياراتها وأسعارها', 'catalog'],
    provider: ['صفحة المزود', 'providers'], search: ['البحث', 'analytics'], favourites: ['المفضلة', 'catalog'],
    booking: ['أسئلة المزود، المواعيد، رقم اللوحة، سياسة الإلغاء', 'orders'], cart: ['السلة والحد الأدنى والأكواد', 'offers'],
    checkout: ['الملخص والدفع والبوابة التجريبية والتأكيد', 'finance'],
    orders: ['الطلبات وتفاصيلها والتتبع والمحادثة والإلغاء والعمل الإضافي والتقييم والإيصال', 'orders'],
    quotes: ['طلب عرض سعر والعروض وقبولها', 'quotes'], packages: ['الباقات وطوابع الولاء', 'packages'],
    offers: ['صفحة العروض', 'offers'], store: ['المتجر وسلته وطلباته والإرجاع', 'store'],
    wallet: ['المحفظة والشحن والتحويل والإهداء والدعوة وطرق الدفع', 'wallet'], support: ['الدعم والتذاكر وطلب اتصال', 'support'],
    notifications: ['الإشعارات وإعداداتها', 'push'], more: ['المزيد والرسائل', 'support'], account: ['الحساب وتصدير البيانات وحذف الحساب', 'customers'],
    address: ['العناوين ودبوس الخريطة', 'customers'], vehicles: ['السيارات المحفوظة', 'customers'], legal: ['عن التطبيق والشروط والخصوصية', 'settings'],
  };
  const WORKER = {
    onboarding: ['اللغة والبداية', 'workers'], auth: ['الدخول برقم الجوال ورمز التحقق، بلا تسجيل', 'workers'],
    home: ['«اليوم»: مهام اليوم بالترتيب', 'dispatch'], jobs: ['المهام والمهمة: انطلقت، سأتأخر، وصلت، الصور، الإضافي، الإغلاق، البلاغ', 'field'],
    chat: ['المحادثة مع العميل والرسائل', 'support'], notifications: ['الإشعارات داخل التطبيق', 'push'],
    account: ['حسابي: المناطق والساعات و«على رأس العمل»', 'workers'],
  };

  function screenMap(app, desc) {
    const g = {};
    for (const f of app.features) (g[f.folder] = g[f.folder] || []).push(f);
    const rows = Object.entries(g).sort((a, b) => b[1].reduce((s, f) => s + f.lines, 0) - a[1].reduce((s, f) => s + f.lines, 0));
    return `<div class="table-scroll"><table class="tbl"><thead><tr><th>المجلد</th><th>ما فيه</th><th>الملفات</th><th class="num">سطور</th><th>تُدار من</th></tr></thead><tbody>${rows.map(([folder, files]) => {
      const d = desc[folder] || ['', ''];
      const page = XD.pages[d[1]];
      return `<tr><td><span class="config-key" style="color:var(--ink)">${h(folder)}</span></td><td>${h(d[0])}</td><td><div class="pill-list">${files.map(f => `<span data-tip="${h(f.file + ': ' + f.lines + ' سطر')}">${h(f.file.replace('.dart', '').replace(/_screen$/, ''))}</span>`).join('')}</div></td><td class="num">${n(files.reduce((s, f) => s + f.lines, 0))}</td><td>${page ? U.link(h(page.title) + ' ←', d[1]) : '—'}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }

  XD.views.add('apps', {
    title: 'خريطة التطبيقين', icon: 'map', group: 'التحكم والتطبيقان',
    render(ctx) {
      const db = ctx.db, A = window.XD_APPS, C = db.real.catalog, AC = C.app;
      const filesC = A.customer.features.length, filesW = A.worker.features.length;

      const checks = [
        ['ok', 'واجهات التطبيقين لكل سيناريو', `${bidi(filesC)} ملف شاشة في تطبيق العميل و${bidi(filesW)} في تطبيق العامل، بحالات الفراغ والخطأ والتحميل.`],
        ['ok', 'الاختبارات', `${bidi(A.customer.tests)} اختباراً في العميل (${bidi(A.customer.testFiles)} ملفاً) و${bidi(A.worker.tests)} في العامل، منها رحلات كاملة ونصوص كبيرة.`],
        ['ok', 'العربية والإنجليزية في تطبيق العميل', 'اتجاه وأرقام وعملة كما في التطبيق.'],
        ['part', 'لغات العمال', 'تطبيق العامل بالعربية والإنجليزية؛ الفلبينية والأوردو والبنغالية لم تُضف (البنية جاهزة).'],
        ['part', 'الكتالوج والأسعار', `${bidi(C.services.length)} خدمة و${bidi(C.offerings.length)} عرضاً بأسعار أمثلة حتى يرسل كل مزود أسعاره.`],
        ['no', 'اتفاق المزودين وموافقتهم على الاسم والشعار', `${bidi(C.providers.length)} جهة حقيقية في الكتالوج لم تنضم (audit §14).`],
        ['no', 'الخادم', 'الحسابات والطلبات والمزامنة بين التطبيقين ولوحة المزود، والإسناد الآلي بالمناطق، ورفع الصور.'],
        ['no', 'لوحة المزود', 'المدير يسجّل عماله ويسند ويرى المهام (العامل لا يسجّل نفسه).'],
        ['no', 'بوابة الدفع والاسترداد', 'Apple Pay ومدى والبطاقات وSTC Pay وتابي وتمارا، وإشعار نتيجة الاسترداد. الآن بوابة تجريبية.'],
        ['no', 'رسائل رمز التحقق SMS', 'الرمز يظهر في مربع «تجريبي» في التطبيقين.'],
        ['no', 'الخرائط وموقع العامل الحي', 'دبوس العنوان، والتتبع أثناء الطريق فقط.'],
        ['no', 'الرقم الوسيط للمكالمات', 'المكالمة الآن تجريبية تسأل كيف انتهت.'],
        ['no', 'خدمة الإشعارات Push', 'الإشعارات داخل التطبيق فقط.'],
        ['no', 'تحليلات الأحداث (PRD §13)', 'التطبيق لا يرسل أحداث القمع بعد؛ صفحة «التحليل» تعرض شكلها.'],
        ['no', 'نظام الدعم CRM', 'التذاكر تُحفظ في الجهاز فقط.'],
        ['no', 'المخزون وشركة التوصيل', 'المتجر يعمل بمخزون ثابت من الكتالوج.'],
        [AC.cr && AC.vat ? 'ok' : 'no', 'بيانات الشركة', `السجل التجاري والرقم الضريبي وبريد الدعم وهاتفه في AppConfig: ${[AC.companyName, AC.cr, AC.vat, AC.supportEmail, AC.supportPhone].filter(v => v == null).length} من 5 فارغة.`],
        ['part', 'الشروط والخصوصية', 'الصفحات موجودة بنص عينة يحتاج مراجعة قانونية.'],
        ['no', 'العمولة ومستحقات المزود والعامل', 'لم يُحدد النموذج؛ «المالية» تعرض حساباً افتراضياً.'],
      ];
      const score = checks.reduce((s, c) => s + (c[0] === 'ok' ? 1 : c[0] === 'part' ? 0.5 : 0), 0) / checks.length;
      const icon = { ok: 'ok', part: 'warn', no: 'circleX' };

      const decisions = [
        ['نموذج العمولة ومستحقات المزود والعامل', 'المالية'], ['حدود التقسيط (50 – 5,000 ر.س)', 'PayConfig'],
        ['مبالغ الشحن وحدوده، والتحويل للبنك وحده الأدنى', 'PayConfig'], ['بطاقات الإهداء: المبالغ والصلاحية 12 شهراً', 'PayConfig'],
        ['مكافأة الدعوة 30 ر.س لكل طرف', 'PayConfig'], ['الطوابع: كل 5 = 25 ر.س، والباقة توفر 15%', 'PayConfig'],
        ['المتجر: التوصيل 15 ر.س ومجاني من 150، المدد، الحد 10 قطع، مدة الإرجاع لكل منتج', 'StoreConfig'],
        ['الجمع بين الكود وخصم المزود لكل حملة (stacksWithOffers)', 'الكتالوج'], ['ما يحدث لزيارات الباقة المنتهية', 'الباقات'],
        ['مدة قفل رمز التحقق ومهلة إعادة الإرسال', 'الأمان'], ['صلاحية عرض السعر 48 ساعة وأيام الضمان', 'عروض الأسعار'],
        ['تطبيق السائق لباص عاملات التنظيف', 'تطبيق العامل'],
      ];

      const kpis = [
        ['المبيعات والصافي والضريبة', 'المالية', 'demo'], ['متوسط قيمة الطلب', 'نظرة عامة', 'demo'], ['قمع الحجز وأحداثه', 'التحليل', 'demo'],
        ['التحويل حسب القسم', 'التحليل', 'demo'], ['نسبة الإكمال والإلغاء وأسبابه', 'نظرة عامة، التحليل', 'demo'], ['الوصول في الموعد والتأخر', 'العمال', 'demo'],
        ['التقييم ووسومه، وأثر التأخر عليه', 'التقييمات، التحليل', 'demo'], ['العودة والمجموعات الشهرية', 'التحليل، العملاء', 'demo'],
        ['تذاكر لكل 100 طلب وزمن الرد', 'الدعم', 'demo'], ['فشل الدفع حسب السبب', 'التحليل', 'demo'], ['قبول عروض الأسعار', 'عروض الأسعار', 'demo'],
        ['استخدام الباقات والطوابع', 'الباقات والولاء', 'demo'], ['التزامات المحافظ والإهداء', 'المالية، المحفظة', 'demo'],
        ['قبول العمل الإضافي والبلاغات والصور', 'من الميدان', 'demo'], ['الكتالوج وصحته', 'الأقسام والخدمات', 'real'], ['قواعد التطبيقين وإعداداتهما', 'إعدادات التطبيقين', 'real'],
      ];

      const html = `
        ${U.head('خريطة التطبيقين وتحليلهما', 'كل شاشة في التطبيقين والصفحة التي تديرها هنا، وما الحقيقي وما التجريبي، وما لم يُبنَ، وما ينتظر قراراً، وكم بقي للإطلاق.', '', U.real())}
        ${U.source('الملفات والسطور والاختبارات من مجلدي التطبيقين (tool/build_data.py)؛ ما لم يُبنَ والقرارات من docs/audit.md في تطبيق العميل وREADME تطبيق العامل.')}
        ${U.tiles([
          { label: 'تطبيق العميل', icon: 'phoneApp', value: `${n(A.customer.libLines)} <span class="muted small">سطراً</span>`, sub: `${n(filesC)} ملف شاشة · ${n(A.customer.tests)} اختباراً` },
          { label: 'تطبيق العامل', icon: 'worker', value: `${n(A.worker.libLines)} <span class="muted small">سطراً</span>`, sub: `${n(filesW)} ملف شاشة · ${n(A.worker.tests)} اختباراً` },
          { label: 'الجاهزية للإطلاق', icon: 'gauge', value: bidi(Math.round(score * 100) + '%'), sub: `${n(checks.filter(c => c[0] === 'ok').length)} جاهز · ${n(checks.filter(c => c[0] === 'part').length)} جزئياً · ${n(checks.filter(c => c[0] === 'no').length)} لم يبدأ`, tone: score < 0.5 ? 'warn' : 'good' },
          { label: 'قرارات تنتظر الاعتماد', icon: 'todo', value: n(decisions.length), go: 'settings' },
        ], 'g4')}
        ${U.section('كيف يتصل كل شيء', U.card(`<div class="flow">
          <div><b>تطبيق العميل</b><span>يتصفح ويحجز ويدفع ويتابع ويقيّم</span></div>${XD.icon('chevL', 20)}
          <div class="missing"><b>الخادم</b><span>لم يُبنَ: الطلبات والدفع والإسناد والمزامنة</span></div>${XD.icon('chevL', 20)}
          <div class="missing"><b>لوحة المزود</b><span>لم تُبنَ: المدير يسجل عماله ويسند</span></div>${XD.icon('chevL', 20)}
          <div><b>تطبيق العامل</b><span>ينطلق ويصل ويصوّر ويطلب الإضافي ويغلق</span></div>
        </div><p class="muted small" style="margin-top:12px">هذه اللوحة تقرأ ما سيقرؤه الخادم من الطرفين. حين يُبنى تُستبدل <span class="config-key">XD.source.build()</span> بقراءات منه بالشكل نفسه، ويصير كل إجراء هنا طلباً إليه.</p>`))}
        ${U.section('جاهزية الإطلاق', U.card(`<ul class="check-list">${checks.map(([s, t, d]) => `<li class="${s}">${XD.icon(icon[s], 18)}<div>${h(t)}<small>${d}</small></div></li>`).join('')}</ul>`), 'جاهز = 1، جزئي = نصف، لم يبدأ = 0.')}
        <div class="grid g2 section">
          ${U.card(`<ul class="check-list">${decisions.map(([t, w]) => `<li class="part">${XD.icon('todo', 18)}<div>${h(t)}<small>${h(w)}</small></div></li>`).join('')}</ul>`, { title: 'قرارات تجارية تنتظر الاعتماد', sub: 'audit §9 و§10، وREADME تطبيق العامل.' })}
          ${U.card(`<table class="lines">${kpis.map(([k, where, src]) => `<tr><td>${h(k)}<div class="muted small">${h(where)}</div></td><td>${src === 'real' ? U.real() : U.demo()}</td></tr>`).join('')}</table>`, { title: 'مؤشرات الأداء في هذه اللوحة', sub: 'كل مؤشر وأين هو. «تجريبي» يصير حقيقياً بربط الخادم دون تغيير الصفحة.' })}
        </div>
        ${U.section('شاشات تطبيق العميل', U.card(screenMap(A.customer, CUSTOMER)), `<span class="config-key">lib/features</span> · ${bidi(filesC)} ملفاً في ${bidi(Object.keys(CUSTOMER).length)} مجلداً.`)}
        ${U.section('شاشات تطبيق العامل', U.card(screenMap(A.worker, WORKER)), `<span class="config-key">lib/features</span> · ${bidi(filesW)} ملفاً.`)}`;
      return U.mount(html, ctx);
    },
  });
})();
