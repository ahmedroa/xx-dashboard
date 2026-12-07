// إعدادات التطبيقين: every number the two apps run on, where it lives, and which wait for a
// decision; and the dashboard's own log of what it changed, with a way to take it all back.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f;
  const { h, bidi, n, money } = F;

  XD.views.add('settings', {
    title: 'إعدادات التطبيقين', icon: 'sliders', group: 'التحكم والتطبيقان',
    render(ctx) {
      const db = ctx.db, C = db.real.catalog, pay = C.pay, S = C.store, R = db.real.worker.rules, A = C.app;
      const m = v => money(v);
      const row = (label, value, key, decide = false, note = '') => `<tr><td>${h(label)}<div class="config-key">${h(key)}</div>${note ? `<div class="muted small">${note}</div>` : ''}</td><td>${value}${decide ? `<div>${U.badge('ينتظر الاعتماد', 'warn')}</div>` : ''}</td></tr>`;
      const missing = v => (v == null || v === '' ? U.badge('لم يُدخل', 'bad', 'alert') : h(v));

      const payT = `<table class="lines">
        ${row('التقسيط (تابي / تمارا)', `${bidi(pay.tabbyParts)} / ${bidi(pay.tamaraParts)} دفعات`, 'PayConfig.tabbyParts / tamaraParts')}
        ${row('حدود التقسيط', `${m(pay.instalmentMin)} – ${m(pay.instalmentMax)}`, 'PayConfig.instalmentMin / Max', true)}
        ${row('مبالغ الشحن السريعة', pay.topUpAmounts.map(m).join('، '), 'PayConfig.topUpAmounts', true)}
        ${row('حدود الشحن', `${m(pay.topUpMin)} – ${m(pay.topUpMax)}`, 'PayConfig.topUpMin / Max', true)}
        ${row('التحويل إلى البنك', pay.withdrawals ? `متاح، من ${m(pay.withdrawMin)}` : 'غير متاح', 'PayConfig.withdrawals / withdrawMin', true)}
        ${row('مبالغ بطاقات الإهداء', pay.giftAmounts.map(m).join('، '), 'PayConfig.giftAmounts', true)}
        ${row('حدود الإهداء وصلاحيته', `${m(pay.giftMin)} – ${m(pay.giftMax)} · ${bidi(pay.giftValidMonths)} شهراً`, 'PayConfig.giftMin / giftMax / giftValidMonths', true)}
        ${row('مكافأة الدعوة', `${m(pay.referralFriend)} للمدعو، ${m(pay.referralInviter)} للداعي`, 'PayConfig.referralFriend / referralInviter', true)}
        ${row('طوابع الولاء', `كل ${bidi(pay.stampsPerReward)} = ${m(pay.stampReward)}`, 'PayConfig.stampsPerReward / stampReward', true)}
        ${row('توفير الباقة', bidi(Math.round(pay.packageSaving * 100) + '%'), 'PayConfig.packageSaving', true)}
      </table>`;
      const storeT = `<table class="lines">
        ${row('رسوم التوصيل', m(S.deliveryFee), 'StoreConfig.deliveryFee', true)}
        ${row('توصيل مجاني من', m(S.freeFrom), 'StoreConfig.freeFrom', true)}
        ${row('مدة التوصيل', Object.entries(S.deliveryDays).map(([c, [a, b]]) => `${h(c)} ${bidi(a)}–${bidi(b)}`).join('، ') + ' يوم', 'StoreConfig.deliveryDays', true)}
        ${row('الحد للمنتج الواحد', `${bidi(S.maxEach)} قطع`, 'StoreConfig.maxEach', true)}
        ${row('رسوم التوصيل في الإرجاع', 'تُسترد فقط حين يكون الخطأ منا ويعود الطلب كاملاً', 'store_orders_screen', true)}
      </table>`;
      const workT = `<table class="lines">
        ${row('«انطلقت» قبل الموعد', F.count(R.setOffBeforeMin, F.W.minute), 'WorkRules.setOffBefore')}
        ${row('«وصلت» قبل الموعد', F.count(R.arriveBeforeMin, F.W.minute), 'WorkRules.arriveBefore')}
        ${row('صور قبل / بعد / الحد', `${bidi(R.photosBefore)} / ${bidi(R.photosAfter)} / ${bidi(R.maxPhotos)}`, 'WorkRules.photosBefore / photosAfter / maxPhotos')}
        ${row('غياب العميل', `${F.count(R.noShowWaitMin, F.W.minute)} ومكالمة`, 'WorkRules.noShowWait / noShowCalls')}
        ${row('خيارات التأخر', R.lateSteps.map(x => bidi(x)).join('، ') + ' دقيقة', 'WorkRules.lateSteps')}
        ${row('سقف العمل الإضافي', m(R.extraMax), 'WorkRules.extraMax')}
        ${row('مدد العمل الإضافي', R.extraMinutes.map(x => bidi(x)).join('، ') + ' دقيقة', 'WorkRules.extraMinutes')}
        ${row('المحادثة بعد المهمة', F.count(R.chatAfterH, F.W.hour), 'WorkRules.chatAfter')}
        ${row('نافذة الشكوى', F.count(R.complaintWindowH, F.W.hour), 'WorkRules.complaintWindow')}
      </table>`;
      const appT = `<table class="lines">
        ${row('اسم التطبيق', h(A.name), 'AppConfig.name')}
        ${row('الإصدار', `<span class="config-key">${h(A.version)}</span>`, 'pubspec.yaml version')}
        ${row('اسم الشركة', missing(A.companyName), 'AppConfig.companyName', false, 'يظهر في «عن التطبيق» والإيصال.')}
        ${row('السجل التجاري', missing(A.cr), 'AppConfig.cr', false, 'مطلوب في الإيصال وصفحة «عن التطبيق».')}
        ${row('الرقم الضريبي', missing(A.vat), 'AppConfig.vat', false, 'بدونه لا يصلح الإيصال فاتورة ضريبية.')}
        ${row('بريد الدعم', missing(A.supportEmail), 'AppConfig.supportEmail')}
        ${row('هاتف الدعم', missing(A.supportPhone), 'AppConfig.supportPhone', false, 'فارغ عمداً في التطبيقين حتى يُعتمد الرقم الرسمي.')}
      </table>`;

      const log = db.panelLog.length ? `<div class="list">${db.panelLog.map(x => `<div class="list-row"><span class="tile-ic">${XD.icon('pencil', 16)}</span><div class="grow"><b>${h(x.text)}</b><span>${F.when(x.at, F.nowWall())}</span></div></div>`).join('')}</div>` : U.empty('لم تغيّر اللوحة شيئاً بعد.');

      const html = `
        ${U.head('إعدادات التطبيقين', 'كل رقم يعمل به التطبيقان، ومكانه في الكود، وما ينتظر قراراً تجارياً قبل الإطلاق.', '', U.real())}
        ${U.source('من lib/app/config.dart في التطبيقين كما هي الآن (tool/refresh.sh يعيد قراءتها). القيم «تنتظر الاعتماد» قيم عينة تعرضها الشاشات كشروط (audit §10). تغييرها يكون في الكود أو من الخادم لاحقاً، لا من هنا.')}
        <div class="grid g2 section">
          ${U.card(payT, { title: 'الدفع والمحفظة والولاء', sub: 'PayConfig: تطبيق العميل' })}
          <div>${U.card(appT, { title: 'هوية التطبيق والشركة', sub: 'AppConfig: تطبيق العميل' })}<div style="height:16px"></div>${U.card(storeT, { title: 'المتجر', sub: 'StoreConfig: تطبيق العميل' })}</div>
        </div>
        <div class="grid g2 section">
          ${U.card(workT, { title: 'قواعد الميدان', sub: 'WorkRules: تطبيق العامل' })}
          ${U.card(`${log}<div class="actions" style="margin-top:14px">${U.btn('امسح كل ما غيّرته اللوحة', 'id="reset"', 'danger', 'trash')}</div>`, { title: 'سجل اللوحة', sub: 'ما غيّرته من هذه اللوحة، محفوظ في هذا المتصفح فقط (localStorage). لا يصل التطبيقين قبل ربط الخادم.' })}
        </div>`;
      return U.mount(html, ctx, node => node.querySelector('#reset').addEventListener('click', async () => {
        const ok = await U.confirm({ title: 'مسح تغييرات اللوحة', danger: true, ok: 'امسح', body: `${F.count(db.ov.log.length, { one: 'تغيير واحد', two: 'تغييران', few: 'تغييرات', many: 'تغييراً', sing: 'تغيير' })} يُمحى، وتعود الأرقام كما يبنيها المصدر. لا يمكن التراجع.` });
        if (!ok) return;
        XD.store.reset();
        U.toast('مسحنا تغييرات اللوحة');
        document.getElementById('refresh').click();
      }));
    },
  });
})();
