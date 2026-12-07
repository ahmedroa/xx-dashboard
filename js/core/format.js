// Numbers, money, dates and words: everything the dashboard prints passes through here.
//
// The apps' rules, kept here:
//   • Western digits in Arabic too, and money as the app writes it: "75 ر.س", "172.50 ر.س".
//   • Any Latin or numeric run inside an Arabic sentence is isolated (U+2066…U+2069),
//     or it jumps to the other end of the line.
//   • Every time is Riyadh time. The dashboard keeps times as "wall" milliseconds:
//     Date.UTC() of the Riyadh clock, read back with getUTC*, so no time zone can shift them.
(function () {
  const XD = (window.XD = window.XD || {});
  const MIN = 60e3, H = 60 * MIN, DAY = 24 * H;
  const RIYADH = 3 * H;

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);
  const bidi = v => (v == null || v === '' ? '' : `⁦${v}⁩`);
  const hb = v => h(bidi(v));
  const dash = '—';

  const n = v => (v == null || Number.isNaN(v) ? dash : Math.round(v).toLocaleString('en-US'));
  const n1 = v => (v == null || Number.isNaN(v) ? dash : (Math.round(v * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 }));

  /** "75 ر.س", "172.50 ر.س", "-20 ر.س": halalas in, the app's own format out. */
  function money(halalas, { short = false } = {}) {
    if (halalas == null || Number.isNaN(halalas)) return dash;
    const neg = halalas < 0;
    const a = Math.abs(Math.round(halalas));
    let fig;
    if (short && a >= 100000000) fig = (a / 100000000).toLocaleString('en-US', { maximumFractionDigits: 2 }) + 'M';
    else if (short && a >= 1000000) fig = (a / 100000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'K';
    else {
      const r = Math.floor(a / 100), c = a % 100;
      fig = r.toLocaleString('en-US') + (c && !short ? '.' + String(c).padStart(2, '0') : '');
    }
    return `${bidi((neg ? '-' : '') + fig)} ر.س`;
  }
  /** Riyals for an axis tick: "12K". */
  const riyalsTick = halalas => {
    const r = halalas / 100;
    if (r >= 1e6) return (r / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'M';
    if (r >= 1e4) return Math.round(r / 1e3).toLocaleString('en-US') + 'K';
    return Math.round(r).toLocaleString('en-US');
  };

  function pct(part, whole, digits = 0) {
    if (!whole) return dash;
    return bidi(`${(part / whole * 100).toFixed(digits)}%`);
  }
  const pctOf = (ratio, digits = 0) => (ratio == null || Number.isNaN(ratio) ? dash : bidi(`${(ratio * 100).toFixed(digits)}%`));
  const signed = v => bidi((v > 0 ? '+' : '') + n(v));

  /* ---------- time ---------- */
  const nowWall = () => Date.now() + RIYADH;
  const dayStart = t => Math.floor(t / DAY) * DAY;
  const dayKey = t => new Date(t).toISOString().slice(0, 10);
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const WEEKDAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

  function clock(t) {
    const d = new Date(t);
    let hh = d.getUTCHours();
    const mm = d.getUTCMinutes();
    const pm = hh >= 12;
    hh = hh % 12 || 12;
    return `${bidi(`${hh}:${String(mm).padStart(2, '0')}`)} ${pm ? 'م' : 'ص'}`;
  }
  const hourLabel = hr => `${(hr % 12) || 12} ${hr >= 12 ? 'م' : 'ص'}`;
  const day = t => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
  const dayShort = t => { const d = new Date(t); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
  const date = t => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const weekday = t => WEEKDAYS[new Date(t).getUTCDay()];

  /** "اليوم، 4:30 م" / "أمس، 9:00 ص" / "الثلاثاء 3 ديسمبر، 8:00 م". */
  function when(t, now = nowWall()) {
    if (t == null) return dash;
    const d0 = dayStart(now), dt = dayStart(t);
    const diff = Math.round((dt - d0) / DAY);
    const named = diff === 0 ? 'اليوم' : diff === -1 ? 'أمس' : diff === 1 ? 'غداً' : `${weekday(t)} ${day(t)}`;
    return `${named}، ${clock(t)}`;
  }

  /* ---------- counted words ----------
     Arabic counts in five shapes: one, two, 3–10, 11–99, and the round hundreds. */
  function count(num, w) {
    const v = Math.round(Math.abs(num));
    if (v === 0) return `${bidi(0)} ${w.few}`;
    if (v === 1) return w.one;
    if (v === 2) return w.two;
    const r = v % 100;
    const word = r >= 3 && r <= 10 ? w.few : r >= 11 ? w.many : w.sing;
    return `${bidi(v.toLocaleString('en-US'))} ${word}`;
  }
  const W = {
    order: { one: 'طلب واحد', two: 'طلبان', few: 'طلبات', many: 'طلباً', sing: 'طلب' },
    day: { one: 'يوم واحد', two: 'يومان', few: 'أيام', many: 'يوماً', sing: 'يوم' },
    hour: { one: 'ساعة', two: 'ساعتان', few: 'ساعات', many: 'ساعة', sing: 'ساعة' },
    minute: { one: 'دقيقة', two: 'دقيقتان', few: 'دقائق', many: 'دقيقة', sing: 'دقيقة' },
    customer: { one: 'عميل واحد', two: 'عميلان', few: 'عملاء', many: 'عميلاً', sing: 'عميل' },
    worker: { one: 'عامل واحد', two: 'عاملان', few: 'عمال', many: 'عاملاً', sing: 'عامل' },
    job: { one: 'مهمة واحدة', two: 'مهمتان', few: 'مهام', many: 'مهمة', sing: 'مهمة' },
    service: { one: 'خدمة واحدة', two: 'خدمتان', few: 'خدمات', many: 'خدمة', sing: 'خدمة' },
    provider: { one: 'مزود واحد', two: 'مزودان', few: 'مزودين', many: 'مزوداً', sing: 'مزود' },
    rating: { one: 'تقييم واحد', two: 'تقييمان', few: 'تقييمات', many: 'تقييماً', sing: 'تقييم' },
    ticket: { one: 'تذكرة واحدة', two: 'تذكرتان', few: 'تذاكر', many: 'تذكرة', sing: 'تذكرة' },
    visit: { one: 'زيارة واحدة', two: 'زيارتان', few: 'زيارات', many: 'زيارة', sing: 'زيارة' },
    item: { one: 'قطعة واحدة', two: 'قطعتان', few: 'قطع', many: 'قطعة', sing: 'قطعة' },
    screen: { one: 'ملف واحد', two: 'ملفان', few: 'ملفات', many: 'ملفاً', sing: 'ملف' },
    test: { one: 'اختبار واحد', two: 'اختباران', few: 'اختبارات', many: 'اختباراً', sing: 'اختبار' },
    photo: { one: 'صورة واحدة', two: 'صورتان', few: 'صور', many: 'صورة', sing: 'صورة' },
    offer: { one: 'عرض واحد', two: 'عرضان', few: 'عروض', many: 'عرضاً', sing: 'عرض' },
    time: { one: 'مرة واحدة', two: 'مرتان', few: 'مرات', many: 'مرة', sing: 'مرة' },
  };

  /** "قبل 5 دقائق", "بعد ساعتين". */
  function ago(t, now = nowWall()) {
    if (t == null) return dash;
    const d = now - t;
    const a = Math.abs(d);
    const pre = d >= 0 ? 'قبل' : 'بعد';
    if (a < MIN) return d >= 0 ? 'الآن' : 'خلال دقيقة';
    if (a < H) return `${pre} ${count(a / MIN, W.minute)}`;
    if (a < DAY) return `${pre} ${count(a / H, W.hour)}`;
    return `${pre} ${count(a / DAY, W.day)}`;
  }
  /** A length of time: "45 دقيقة", "3 ساعات و10 دقائق". */
  function dur(ms) {
    if (ms == null || Number.isNaN(ms)) return dash;
    const m = Math.round(ms / MIN);
    if (Math.abs(m) < 60) return count(m, W.minute);
    const hrs = Math.floor(m / 60), rest = m % 60;
    if (hrs >= 48) return count(Math.round(m / 1440), W.day);
    return rest ? `${count(hrs, W.hour)} و${count(rest, W.minute)}` : count(hrs, W.hour);
  }

  const trim = (v, max = 80) => { const s = String(v ?? ''); return s.length > max ? s.slice(0, max - 1) + '…' : s; };

  /** "+966 5•• ••• 123": the dashboard never shows a whole phone number. */
  const phone = p => (p ? bidi(p.slice(0, 5) + '•• ••• ' + p.slice(-3)) : dash);

  XD.f = {
    MIN, H, DAY, RIYADH, h, bidi, hb, dash, n, n1, money, riyalsTick, pct, pctOf, signed,
    nowWall, dayStart, dayKey, clock, hourLabel, day, dayShort, date, weekday, when, ago, dur,
    count, W, trim, phone, MONTHS, WEEKDAYS, WEEKDAYS_SHORT,
  };

  /** An icon: decoration only, so the row or button that carries it carries the name. */
  XD.icon = (name, size = 18, cls = '') => {
    const body = (window.XD_ICONS || {})[name] || window.XD_ICONS.alert;
    return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  };
})();
