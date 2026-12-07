// الإشعارات: a campaign to customers or workers, who it would reach, and the automatic notices
// both apps already send on each state.
(function () {
  const XD = window.XD;
  const U = XD.ui, F = XD.f, L = XD.L;
  const { h, hb, bidi, n, DAY } = F;

  function audiences(db, city) {
    const c = db.customers.filter(x => x.notifyOn && (!city || x.city === city));
    return [
      { key: 'all', label: 'كل العملاء (الإشعارات مفعّلة)', rows: c },
      { key: 'marketing', label: 'من يقبل الرسائل التسويقية', rows: c.filter(x => x.marketing) },
      { key: 'inactive', label: 'لم يطلبوا منذ 60 يوماً ويقبلون التسويق', rows: c.filter(x => x.marketing && x.firstOrderAt && db.now - x.lastActive > 60 * DAY) },
      { key: 'never', label: 'سجّلوا ولم يطلبوا بعد ويقبلون التسويق', rows: c.filter(x => x.marketing && !x.firstOrderAt) },
      { key: 'wallet', label: 'في محفظتهم رصيد', rows: c.filter(x => (db.balance[x.id] || 0) > 0) },
      { key: 'workers', label: 'العمال (تطبيق العامل)', rows: db.workers.filter(x => !city || x.city === city), workers: true },
    ];
  }
  const AUD = { all: 'كل العملاء', marketing: 'من يقبل التسويق', inactive: 'الغائبون', never: 'لم يطلبوا بعد', wallet: 'أصحاب الرصيد', workers: 'العمال' };

  XD.views.add('push', {
    title: 'الإشعارات', icon: 'bell', group: 'التحكم والتطبيقان',
    render(ctx) {
      const db = ctx.db;
      let city = '';
      const preview = (t, b, workers) => `<div class="phone-preview"><div class="screen"><div class="notif"><span class="app-ic">${workers ? 'W' : 'xx'}</span><div><b>${h(t || 'عنوان الإشعار')}</b><p>${h(b || 'نص الإشعار يظهر هنا كما يراه الجوال.')}</p></div></div></div></div>`;
      const options = () => audiences(db, city).map(a => `<option value="${a.key}">${h(a.label)} · ${bidi(n(a.rows.length))}</option>`).join('');

      const log = db.pushLog.map(p => `<div class="list-row"><span class="tile-ic">${XD.icon('bell', 16)}</span><div class="grow"><b>${h(p.title)}</b><span>${h(p.body)}</span><span>${h(AUD[p.audience] || p.audienceLabel || p.audience)}${p.count != null ? ` · ${bidi(n(p.count))}` : ''} · ${F.when(p.at, db.now)}</span></div>${p.panel ? U.badge('سُجّل من اللوحة', 'info') : U.demo()}</div>`).join('');

      const html = `
        ${U.head('الإشعارات', 'رسالة لشريحة من العملاء أو للعمال، ومن ستصل، وما يرسله التطبيقان وحدهما عند كل حالة.')}
        ${U.callout('<b>لا خدمة إشعارات بعد:</b> تطبيق العميل وتطبيق العامل يعرضان إشعاراتهما داخل التطبيق فقط (README تطبيق العامل: «الإشعارات: داخل التطبيق فقط، بلا Push»). الإرسال هنا يُسجَّل في سجل اللوحة ولا يصل أي جوال حتى يُربط مزود الإشعارات. الشريحة تحترم موافقة العميل على التسويق.', 'warn', 'bell')}
        <div class="grid g2 section">
          ${U.card(`<form id="pf" class="form-grid" style="grid-template-columns:1fr">
              <label class="field">المدينة<select name="city"><option value="">كل المدن</option>${db.CITIES.map(c => `<option>${h(c.ar)}</option>`).join('')}</select></label>
              <label class="field">إلى<select name="aud">${options()}</select></label>
              <label class="field">العنوان <span class="muted small" id="tc">0/40</span><input name="title" maxlength="40" required placeholder="مثلاً: غسيل سيارتك عند الباب"></label>
              <label class="field">النص <span class="muted small" id="bc">0/120</span><textarea name="body" maxlength="120" required placeholder="جملة واحدة واضحة، بلا أرقام جوال أو روابط خارجية."></textarea></label>
              <div class="actions">${U.btn('سجّل الإرسال', 'type="submit" id="send"', 'primary', 'send')}</div>
            </form>`, { title: 'رسالة جديدة' })}
          ${U.card(`<div id="pv" style="display:flex;justify-content:center">${preview('', '', false)}</div><p class="muted small" style="margin-top:12px;text-align:center" id="reach"></p>`, { title: 'كما تظهر' })}
        </div>
        ${U.section('السجل', U.card(`<div class="list">${log || U.empty('لا إشعارات.')}</div>`), 'حملات سابقة تجريبية، وما سجّلته من هنا.')}
        <div class="grid g2 section">
          ${U.card(`<table class="lines">${Object.entries(L.notice).map(([k, v]) => `<tr><td>${h(v)}</td><td class="config-key">${h(k)}</td></tr>`).join('')}</table>`, { title: 'يرسلها تطبيق العميل وحده', sub: 'عند كل تغيّر في الطلب (NoticeKind). العميل يتحكم فيها من «إعدادات الإشعارات».', right: U.real() })}
          ${U.card(`<table class="lines">${Object.entries(L.workerNotice).map(([k, v]) => `<tr><td>${h(v)}</td><td class="config-key">${h(k)}</td></tr>`).join('')}</table>`, { title: 'يرسلها تطبيق العامل وحده', sub: 'عند الإسناد والتغيير ورد العميل (NoticeKind في تطبيق العامل).', right: U.real() })}
        </div>`;
      return U.mount(html, ctx, node => {
        const f = node.querySelector('#pf');
        const upd = () => {
          const aud = audiences(db, city).find(a => a.key === f.elements.aud.value);
          node.querySelector('#pv').innerHTML = preview(f.elements.title.value, f.elements.body.value, aud.workers);
          node.querySelector('#tc').textContent = `${f.elements.title.value.length}/40`;
          node.querySelector('#bc').textContent = `${f.elements.body.value.length}/120`;
          node.querySelector('#reach').innerHTML = `ستصل إلى ${aud.workers ? F.count(aud.rows.length, F.W.worker) : F.count(aud.rows.length, F.W.customer)}${city ? ' في ' + h(city) : ''}.`;
        };
        f.elements.city.addEventListener('change', () => { city = f.elements.city.value; const v = f.elements.aud.value; f.elements.aud.innerHTML = options(); f.elements.aud.value = v; upd(); });
        f.addEventListener('input', upd);
        f.addEventListener('submit', async e => {
          e.preventDefault();
          const aud = audiences(db, city).find(a => a.key === f.elements.aud.value);
          if (/(\+?9665|05)\d{8}|https?:\/\//.test(f.elements.title.value + f.elements.body.value)) return U.toast('لا أرقام جوال ولا روابط خارجية في الإشعار', true);
          const ok = await U.confirm({ title: 'تسجيل الإرسال', body: `«${h(f.elements.title.value)}» إلى ${h(aud.label)}${city ? ' في ' + h(city) : ''}: ${bidi(n(aud.rows.length))}. يُسجَّل في سجل اللوحة ولا يصل أحداً قبل ربط مزود الإشعارات.`, ok: 'سجّل' });
          if (!ok) return;
          XD.act.push(db, { audience: aud.key, audienceLabel: aud.label + (city ? ' · ' + city : ''), title: f.elements.title.value.trim(), body: f.elements.body.value.trim(), count: aud.rows.length });
          U.toast('سجّلنا الإشعار');
          ctx.rerender();
        });
        upd();
      });
    },
  });
})();
