// The data source. Every page reads from one object, `db`, built here once per load.
//
// What is real and what is not:
//   • Real, from the apps' code (js/data, tool/refresh.sh): the catalogue (sections, services,
//     providers, offerings, options and prices, questions), the codes, packages, store products,
//     the money terms (PayConfig, StoreConfig), the worker rules (WorkRules), and the worker
//     app's two workers with their exact sample week.
//   • Demo: everything that would come from a server: customers, orders, payments, jobs of the
//     other workers, reviews, tickets, quotes, wallets, store orders, the funnel. No server exists
//     yet (both READMEs say so), so this file plays it, by the apps' own rules: the same states,
//     the same prices, the same fees and windows. It is seeded, so it reads the same on every load
//     of the same day, and it is built around today, so it never opens on an empty day.
//
// To connect the real server, replace build() with reads that return the same shape. No page
// knows where `db` came from.
(function () {
  const XD = window.XD;
  const { MIN, H, DAY, nowWall, dayStart } = XD.f;
  const C = window.XD_CATALOG, WK = window.XD_WORKER;
  const HISTORY = 180;          // days of demo history: "الكل" means these
  const SEED = 20261207;

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- names and places (demo) ---------- */
  const MALE = ['محمد', 'عبدالله', 'فهد', 'خالد', 'سعود', 'عبدالرحمن', 'سلطان', 'تركي', 'فيصل', 'نايف', 'ماجد', 'بندر', 'عمر', 'يوسف', 'ناصر', 'راكان', 'مشاري', 'زياد', 'حمد', 'سلمان'];
  const FEMALE = ['نورة', 'سارة', 'ريم', 'هيا', 'لمى', 'منيرة', 'العنود', 'جواهر', 'شهد', 'رهف', 'دانة', 'أمل', 'مها', 'لطيفة', 'غادة', 'أسماء', 'رغد', 'جود', 'ليان', 'وعد'];
  const FAMILY = ['العتيبي', 'القحطاني', 'الدوسري', 'الشهري', 'الغامدي', 'الزهراني', 'المطيري', 'الحربي', 'العنزي', 'السبيعي', 'الشمري', 'العمري', 'المالكي', 'القرني', 'الأحمدي', 'الجهني', 'البقمي', 'السهلي', 'الرشيدي', 'التميمي'];
  // Workers' names as written in their papers, Latin (worker app: WorkerProfile.name).
  const W_FEMALE = ['Joy', 'Grace', 'Analyn', 'Rosalie', 'Jenny', 'Lovely', 'Mary Ann', 'Sunita', 'Priya', 'Nisha', 'Fatima', 'Ayesha', 'Rina', 'Shirin', 'Lalita', 'Christine', 'Liza', 'Marites', 'Divya', 'Hasina', 'Kamala', 'Rehana', 'Josephine', 'Mercy'];
  const W_FEMALE_LAST = ['Dela Cruz', 'Reyes', 'Bautista', 'Mendoza', 'Garcia', 'Aquino', 'Flores', 'Rai', 'Kumari', 'Thapa', 'Begum', 'Siddiqui', 'Akter', 'Sultana', 'Gurung', 'Ramos', 'Navarro', 'Nair', 'Khatun', 'Tamang'];
  const W_MALE = ['Abdul', 'Imran', 'Rahul', 'Sajid', 'Anwar', 'Bilal', 'Arjun', 'Ramesh', 'Suresh', 'Kamal', 'Faisal', 'Tariq', 'Nasir', 'Shahid', 'Rizwan', 'Jamal', 'Mahmoud', 'Yasser', 'Khalid', 'Ali', 'Omar', 'Sameer', 'Vinod', 'Joseph', 'Asif', 'Zahid', 'Habib', 'Ravi'];
  const W_MALE_LAST = ['Karim', 'Hossain', 'Das', 'Ali', 'Hussain', 'Ahmed', 'Nair', 'Kumar', 'Babu', 'Uddin', 'Khan', 'Mahmood', 'Iqbal', 'Akhtar', 'Hasan', 'Saeed', 'Adel', 'Raza', 'Farooq', 'Patel', 'Thomas', 'Mathew', 'Rahman', 'Shankar'];
  const MANAGERS = ['سعد', 'فهد', 'نواف', 'عبدالعزيز', 'بندر', 'ماجد', 'يزيد'];
  const MANAGERS_F = ['هند', 'نوف', 'أريج', 'منى'];

  const grid = C.districts.flat();
  const CITIES = [
    { ar: 'الرياض', share: 0.58, districts: [...grid, 'العليا', 'الورود', 'السليمانية', 'قرطبة', 'الروضة'], w: [...grid.map(() => 3), 1, 1, 1, 1, 1] },
    { ar: 'جدة', share: 0.27, districts: ['الروضة', 'الزهراء', 'السلامة', 'النعيم', 'الشاطئ', 'البوادي', 'الصفا', 'المحمدية'], w: [1, 1, 1, 1, 1, 1, 1, 1] },
    { ar: 'الدمام', share: 0.15, districts: ['الفيصلية', 'الشاطئ', 'الريان', 'النور', 'الفيحاء', 'الجلوية', 'الروضة'], w: [1, 1, 1, 1, 1, 1, 1] },
  ];
  const CITY = Object.fromEntries(CITIES.map(c => [c.ar, c]));

  const CAT_SHARE = { home: 0.29, cars: 0.22, salon: 0.18, health: 0.12, men: 0.06, fashion: 0.05, pets: 0.04, offices: 0.025, charity: 0.015 };
  // Viewing a service → paying, per section (demo; PRD §27 asks for it per category).
  const CAT_CONV = { cars: 0.079, home: 0.068, salon: 0.051, health: 0.044, men: 0.061, fashion: 0.032, pets: 0.049, offices: 0.026, charity: 0.09 };
  const HOUR_W = [1, 0.5, 0.3, 0.2, 0.2, 0.3, 0.6, 1.2, 2, 2.6, 2.8, 2.7, 2.4, 2.1, 2, 2.1, 2.3, 2.4, 2.6, 2.9, 3.1, 3, 2.4, 1.6];
  const WEEK_W = [0.95, 0.92, 0.97, 1.03, 1.18, 0.82, 1.13];   // Sunday first
  const WINDOWS = [8, 10, 12, 16, 18, 20];                       // xx: SampleCatalog._windows, two-hour visits
  const WINDOW_W = [0.9, 1.1, 0.8, 1, 1.2, 1];

  // xx: lib/data/work.dart, the extra work each section's technician may ask for.
  const EXTRAS = {
    cars: ['تنظيف المحرك بالبخار', 6000, 20], home: ['استبدال خلاط المغسلة', 14500, 30], salon: ['حمام مغذ للأظافر', 4000, 15],
    pets: ['قص الأظافر وتنظيف الأذنين', 3500, 15], offices: ['تنظيف زجاج الواجهة من الداخل', 9000, 40],
  };
  const EXTRA_FALLBACK = ['قطعة غيار إضافية', 5000, 15];
  // xx: lib/data/work.dart quoteScopes: the cheaper the offer, the less it covers.
  const SCOPES = [{ factor: 0.95, warranty: 0, later: 2 }, { factor: 1.15, warranty: 30, later: 1 }, { factor: 1.35, warranty: 90, later: 0 }];

  const COMMENTS_GOOD = ['شغل ممتاز، شكراً.', 'دقيق في الموعد ومرتب.', 'الخدمة أفضل مما توقعت.', 'تعامل راقٍ وشغل نظيف.', 'سأحجز مرة ثانية.', 'سريع ومتقن.'];
  const COMMENTS_BAD = ['تأخر عن الموعد بدون تنبيه.', 'لم يكمل كل ما طلبته.', 'الشغل يحتاج إعادة.', 'السعر لا يناسب مستوى الخدمة.'];
  const TICKET_BODY = {
    order: ['الفني تأخر أكثر من نصف ساعة ولم يرد على الاتصال.', 'أريد تغيير العنوان لكن الطلب لا يسمح.', 'الطلب ما زال بانتظار التأكيد من أمس.'],
    payment: ['خُصم المبلغ مرتين من البطاقة.', 'ألغيت الطلب ولم يصلني الاسترداد بعد.', 'لماذا خُصمت رسوم إلغاء؟ ألغيت قبل الموعد بوقت.'],
    provider: ['النتيجة ليست كما وُصفت في الخدمة.', 'العامل لم يكمل العمل وغادر مبكراً.', 'التعامل لم يكن لائقاً.'],
    app: ['التطبيق يغلق عند فتح صفحة الدفع.', 'لا يظهر رمز التحقق.', 'الخريطة لا تحدد موقعي بدقة.'],
    account: ['أريد تغيير رقم الجوال المسجل.', 'كيف أحذف عنواناً قديماً؟', 'لم تصلني مكافأة الدعوة.'],
    warranty: ['المكيف عاد يسرب بعد الصيانة بأسبوع.', 'ظهرت بقع بعد التنظيف، أريد زيارة ضمان.'],
    other: ['هل تقدمون الخدمة في الخبر؟', 'أريد التعاون معكم كمزود خدمة.'],
  };
  const QUOTE_TEXT = {
    home: ['تسريب تحت مغسلة المطبخ والخشب انتفخ.', 'أبغى صيانة شاملة لثلاث مكيفات سبليت.', 'باب غرفة النوم لا يقفل والمفصلات مكسورة.'],
    cars: ['حماية نانو كاملة لسيارة جديدة.', 'تظليل كامل مع عزل حراري.'],
    offices: ['تنظيف مكتب 300 متر أسبوعياً.', 'تعقيم مكتب بعد إصابات.'],
    fashion: ['تفصيل 4 ثياب شتوية بقماشي.', 'تعديل مقاس فستان سهرة.'],
  };

  /* ---------- the dashboard's own changes (kept in this browser) ---------- */
  const KEY = 'xx-dashboard-overrides-v1';
  const blank = () => ({ orders: {}, tickets: {}, reviews: {}, workers: {}, offerings: {}, codes: {}, newCodes: [], withdrawals: {}, storeOrders: {}, push: [], log: [] });
  XD.store = {
    read() {
      try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return blank(); }
    },
    write(ov) { try { localStorage.setItem(KEY, JSON.stringify(ov)); } catch { /* private mode: changes last until reload */ } },
    reset() { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } },
  };

  function build() {
    const R = mulberry(SEED);
    const between = (a, b) => a + R() * (b - a);
    const int = (a, b) => Math.floor(between(a, b + 1));
    const chance = p => R() < p;
    const pick = arr => arr[Math.floor(R() * arr.length)];
    function wpick(items, weights) {
      let s = 0;
      for (const w of weights) s += w;
      let r = R() * s;
      for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
      return items[items.length - 1];
    }
    function normal() { let u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); }
    const lognorm = (median, spread) => median * Math.exp(normal() * spread);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const digits = k => Array.from({ length: k }, () => int(0, 9)).join('');

    const now = nowWall();
    const today0 = dayStart(now);
    const start0 = today0 - (HISTORY - 1) * DAY;

    /* ---------- the catalogue, indexed ---------- */
    const by = (arr, k = 'id') => Object.fromEntries(arr.map(x => [x[k], x]));
    const group = (arr, k) => arr.reduce((m, x) => ((m[x[k]] = m[x[k]] || []).push(x), m), {});
    const cat = by(C.categories), sub = by(C.subcategories), svc = by(C.services), prov = by(C.providers), off = by(C.offerings);
    const offBySvc = group(C.offerings, 'service');
    const svcByCat = group(C.services, 'cat');
    const provCats = {};
    const provSubs = {};
    for (const o of C.offerings) {
      (provCats[o.provider] = provCats[o.provider] || new Set()).add(svc[o.service].cat);
      (provSubs[o.provider] = provSubs[o.provider] || new Set()).add(svc[o.service].sub);
    }
    const covers = (p, city) => !p.cities.length || p.cities.includes(city);
    const pkgByOffering = group(C.packages, 'offering');
    const codeBy = by(C.codes, 'code');
    const P = C.pay;

    /* ---------- workers: each provider's team (demo) + the worker app's two ---------- */
    const workers = [];
    const teams = {};
    const usedNames = new Set();
    function workerName(female) {
      for (let t = 0; t < 50; t++) {
        const nm = female ? `${pick(W_FEMALE)} ${pick(W_FEMALE_LAST)}` : `${pick(W_MALE)} ${pick(W_MALE_LAST)}`;
        if (!usedNames.has(nm)) { usedNames.add(nm); return nm; }
      }
      return female ? 'Worker ' + workers.length : 'Worker ' + workers.length;
    }
    for (const p of C.providers) {
      const cats = [...(provCats[p.id] || [])];
      const subs = [...(provSubs[p.id] || [])];
      const cleaning = subs.length && subs.every(s => ['home-clean', 'home-deep', 'home-hourly', 'home-laundry'].includes(s));
      const women = cats.includes('salon') || cleaning;
      const mixed = !women && cats.includes('health');
      const offCount = C.offerings.filter(o => o.provider === p.id).length;
      const size = clamp(Math.ceil(offCount * 0.45) + 1, 2, 8);
      const served = p.cities.length ? p.cities : CITIES.map(c => c.ar);
      const shareSum = served.reduce((s, c) => s + CITY[c].share, 0);
      const manager = women ? pick(MANAGERS_F) : pick(MANAGERS);
      teams[p.id] = [];
      for (const city of served) {
        const k = Math.max(1, Math.round(size * CITY[city].share / shareSum));
        for (let i = 0; i < k; i++) {
          const female = women || (mixed && i % 2 === 0);
          const ci = CITY[city];
          const areas = [];
          while (areas.length < Math.min(ci.districts.length, int(3, 5))) {
            const d = wpick(ci.districts, ci.w);
            if (!areas.includes(d)) areas.push(d);
          }
          const shift = cats.includes('salon') ? [12, 23] : pick([[8, 20], [7, 22], [9, 21], [8, 18]]);
          const w = {
            id: 'W-' + (2001 + workers.length), name: workerName(female), female,
            phone: '+9665' + digits(8), provider: p.id, providerName: p.ar, manager,
            skills: cats, city, areas, shiftStart: shift[0], shiftEnd: shift[1],
            offDays: [chance(0.75) ? 5 : 6], transport: cleaning ? 'company' : 'self',
            since: today0 - int(200, 1100) * DAY, onDuty: chance(0.92), source: 'demo',
          };
          workers.push(w);
          teams[p.id].push(w);
        }
      }
    }
    // The worker app's company and its two workers, exactly as the worker app has them.
    const WORKER_APP = 'worker-app';
    const parse = s => Date.parse(s + 'Z');
    const exportNow = parse(WK.now);
    const sameDayShift = Math.round((now - exportNow) / (30 * MIN)) * 30 * MIN;
    const dayShift = today0 - dayStart(exportNow);
    const seededJobs = [];
    teams[WORKER_APP] = [];
    WK.workers.forEach((x, i) => {
      const skill = x.skills[0] === 'carWash' ? 'cars' : 'home';
      const w = {
        id: 'W-APP-' + (i + 1), name: x.name, female: x.skills[0] === 'cleaning', phone: x.phone,
        provider: WORKER_APP, providerName: x.provider, manager: x.manager, skills: [skill],
        trade: x.skills[0] === 'carWash' ? 'غسيل سيارات متنقل' : 'تنظيف منازل بالساعة',
        city: 'الرياض', areas: x.areas, shiftStart: x.shiftStart, shiftEnd: x.shiftEnd,
        offDays: x.offDays.map(d => d % 7), transport: x.transport, since: parse(x.since),
        rating: x.rating, onDuty: true, source: 'worker-app',
      };
      workers.push(w);
      teams[WORKER_APP].push(w);
      for (const j of x.jobs) {
        const st = parse(j.start);
        const shift = dayStart(st) === dayStart(exportNow) ? sameDayShift : dayShift;
        const at = s => parse(s) + shift;
        seededJobs.push({
          id: 'J-' + j.id, number: j.number, orderId: null, workerId: w.id, providerId: WORKER_APP,
          kind: skill, title: j.title, photo: j.photo, customer: j.customer,
          address: { city: 'الرياض', district: j.address.district, street: j.address.street, building: j.address.building, directions: j.address.directions },
          start: at(j.start), end: at(j.end), transport: j.transport, items: j.items, answers: j.answers, note: j.note,
          status: j.status, seen: j.seen,
          events: j.events.map(e => ({ kind: e.kind, at: at(e.at), by: e.by, note: e.note, amount: e.amount })),
          photos: { before: j.photos.filter(p => p.stage === 'before').length, after: j.photos.filter(p => p.stage === 'after').length },
          extras: j.extras.map(e => ({ title: e.title, price: e.price, minutes: e.minutes, state: e.state, at: at(e.at) })),
          issue: j.issue ? { kind: j.issue.kind, at: at(j.issue.at), note: j.issue.note } : null,
          review: j.review ? { stars: j.review.stars, tags: j.review.tags, comment: j.review.comment, at: at(j.review.at) } : null,
          calls: j.calls, messages: j.messages.length, cancelReason: j.cancelReason, source: 'worker-app',
        });
      }
    });

    /* ---------- customers ---------- */
    const customers = [];
    const pool = [];            // customer indices, each repeated by how often they order
    let fresh = [];             // signed up recently and not ordered yet
    const wallet = [];          // every wallet entry, signed halalas
    const credits = {};         // customer → [{at, amount}] credits, for "what was there at time t"
    const debits = {};          // customer → halalas spent from the wallet so far
    function walletAt(cid, t) {
      let s = 0;
      for (const c of credits[cid] || []) if (c.at <= t) s += c.amount;
      return s - (debits[cid] || 0);
    }
    let wseq = 0;
    function entry(cid, kind, amount, at, extra = {}) {
      if (at > now || !amount) return null;
      const e = { id: 'WL-' + (++wseq), customerId: cid, kind, amount, at, ...extra };
      wallet.push(e);
      if (amount > 0) (credits[cid] = credits[cid] || []).push({ at, amount });
      else debits[cid] = (debits[cid] || 0) - amount;
      return e;
    }

    function newCustomer(at) {
      const female = chance(0.46);
      const ci = wpick(CITIES, CITIES.map(c => c.share));
      const source = wpick(['store', 'referral', 'social', 'search'], [0.42, 0.18, 0.25, 0.15]);
      const c = {
        id: 'C-' + (10001 + customers.length), name: `${pick(female ? FEMALE : MALE)} ${pick(FAMILY)}`, female,
        phone: '+9665' + digits(8), city: ci.ar, district: wpick(ci.districts, ci.w), createdAt: at,
        lang: chance(0.14) ? 'en' : 'ar', marketing: chance(0.41), source,
        addresses: 1 + (chance(0.35) ? 1 : 0) + (chance(0.1) ? 1 : 0), vehicles: 0,
        invitedBy: null, inviteCode: 'XX' + digits(4), orderIds: [], stamps: {}, lastOffering: null,
        lastActive: at, firstOrderAt: null, notifyOn: chance(0.78),
      };
      if (source === 'referral' && customers.length > 20) {
        c.invitedBy = customers[int(0, customers.length - 1)].id;
        entry(c.id, 'referral', P.referralFriend, at + 2 * MIN, { note: 'كود دعوة' });
      }
      const idx = customers.push(c) - 1;
      const weight = wpick([1, 2, 4, 8], [0.5, 0.25, 0.15, 0.1]);
      for (let i = 0; i < weight; i++) pool.push(idx);
      fresh.push(idx);
      return c;
    }

    /* ---------- orders ---------- */
    const orders = [];
    const jobs = [];
    const packagesSold = [];
    const tickets = [];
    const reports = [];
    const quotes = [];
    const gifts = [];
    const withdrawals = [];
    const storeOrders = [];
    const load = {};            // worker|day → jobs, so the busiest worker isn't picked first
    let oseq = 0, tseq = 0, pseq = 0;

    const disc = (o, p) => (o.discount ? Math.round(p * (100 - o.discount) / 100) : p);
    function priceOf(o) {
      const parts = [];
      let unit = 0, minutes = null;
      for (const g of o.groups) {
        const avail = g.choices.filter(c => c.available);
        if (!avail.length) continue;
        let chosen = [];
        if (g.required) chosen = [wpick(avail, avail.map((c, i) => 1 / (1 + i * 0.6)))];
        else if (g.multiple) chosen = avail.filter(() => chance(0.22));
        else if (chance(0.3)) chosen = [pick(avail)];
        for (const c of chosen) {
          unit += disc(o, c.price);
          parts.push(c.ar);
          const hm = /^h(\d+)$/.exec(c.id), mm = /^m(\d+)$/.exec(c.id);
          if (hm) minutes = +hm[1] * 60;
          if (mm) minutes = +mm[1];
        }
      }
      return { unit, parts, minutes };
    }

    function chooseOffering(cu) {
      if (cu.lastOffering && chance(0.33)) {
        const o = off[cu.lastOffering];
        if (o && o.available && covers(prov[o.provider], cu.city)) return o;
      }
      const cats = Object.keys(CAT_SHARE);
      for (let t = 0; t < 6; t++) {
        const catId = wpick(cats, cats.map(k => CAT_SHARE[k]));
        const svcs = svcByCat[catId] || [];
        if (!svcs.length) continue;
        const s = wpick(svcs, svcs.map(x => (offBySvc[x.id] || []).length));
        const offs = (offBySvc[s.id] || []).filter(o => o.available && covers(prov[o.provider], cu.city));
        if (offs.length) return wpick(offs, offs.map(o => (o.featured ? 2 : 1) * (prov[o.provider].rating ? prov[o.provider].rating[0] - 3.6 : 0.6)));
      }
      return null;
    }

    function slotFor(createdAt, p) {
      const lag = wpick([0, 1, 2, 3, 4, 5, 6], [0.32, 0.36, 0.14, 0.08, 0.05, 0.03, 0.02]);
      for (let k = lag; k < lag + 4; k++) {
        const d0 = dayStart(createdAt) + k * DAY;
        const wd = new Date(d0).getUTCDay();
        const ok = WINDOWS.map((hr, i) => [hr, WINDOW_W[i]]).filter(([hr]) => (wd !== 5 || hr >= (p ? p.fridayFromHour : 16)) && d0 + hr * H >= createdAt + 2 * H);
        if (ok.length) {
          const hr = wpick(ok.map(x => x[0]), ok.map(x => x[1]));
          return d0 + hr * H;
        }
      }
      return dayStart(createdAt) + 2 * DAY + 10 * H;
    }

    function chooseWorker(providerId, city, catId, at) {
      const team = teams[providerId] || [];
      const wd = new Date(at).getUTCDay();
      let c = team.filter(w => w.city === city && w.skills.includes(catId) && !w.offDays.includes(wd) && (catId !== 'salon' || w.female));
      if (!c.length) c = team.filter(w => w.city === city);
      if (!c.length) c = team;
      if (!c.length) return null;
      const dk = dayStart(at);
      let best = null, bestLoad = Infinity;
      for (const w of c) {
        const l = (load[w.id + '|' + dk] || 0) + R() * 0.9;
        if (l < bestLoad) { best = w; bestLoad = l; }
      }
      load[best.id + '|' + dk] = (load[best.id + '|' + dk] || 0) + 1;
      return best;
    }

    function chooseMethod(cu, total, at) {
      if (total <= 0) return { method: 'none', walletPaid: 0 };
      let method = wpick(['applePay', 'mada', 'card', 'stcPay', 'tabby', 'tamara', 'googlePay', 'wallet'], [0.33, 0.22, 0.09, 0.08, 0.07, 0.05, 0.04, 0.06]);
      if ((method === 'tabby' || method === 'tamara') && (total < P.instalmentMin || total > P.instalmentMax)) method = 'applePay';
      let walletPaid = 0;
      if (method === 'wallet') {
        if (walletAt(cu.id, at) < total) {
          if (chance(0.65) && total <= P.topUpMax) {
            const need = total - Math.max(0, walletAt(cu.id, at));
            const amount = P.topUpAmounts.find(a => a >= need) || Math.ceil(need / 1000) * 1000;
            entry(cu.id, 'topUp', amount, at - int(2, 6) * MIN, { method: pick(['applePay', 'mada', 'card']) });
          } else method = 'mada';
        }
        if (method === 'wallet') walletPaid = total;
      } else if (chance(0.08)) {
        const have = walletAt(cu.id, at);
        if (have >= 1000) walletPaid = Math.min(have, total - 100);
      }
      return { method, walletPaid };
    }

    function activePackage(cu, offeringId, at) {
      return packagesSold.find(k => k.customerId === cu.id && k.offering === offeringId && !k.cancelledAt && at < k.expiresAt && k.used.length < k.visits && k.boughtAt <= at);
    }

    /** One order through its whole life. Only what happened up to now is written. */
    function placeOrder(cu, createdAt, given) {
      let o = null, p, s, lines, subtotal, minutes = null, travelFee = 0;
      if (given) {
        p = prov[given.provider]; s = svc[given.service];
        lines = [{ title: s.ar, options: ['عرض سعر مقبول'], qty: 1, unit: given.price }];
        subtotal = given.price;
      } else {
        o = chooseOffering(cu);
        if (!o) return null;
        p = prov[o.provider]; s = svc[o.service];
        const pr = priceOf(o);
        let qty = Math.min(o.maxQty, wpick([1, 2, 3], [0.82, 0.13, 0.05]));
        while (pr.unit * qty < p.minOrder && qty < o.maxQty) qty++;
        if (pr.unit * qty < p.minOrder) return null;
        subtotal = pr.unit * qty;
        minutes = pr.minutes;
        lines = [{ title: s.ar, options: pr.parts, qty, unit: pr.unit }];
        travelFee = subtotal > 0 ? p.travelFee : 0;
      }
      let discount = 0, code = null;
      if (!given && o && !o.discount && subtotal > 0) {
        const r = R();
        if (s.cat === 'home' && r < 0.07) code = 'HOME15';
        else if (r < 0.14) code = 'XX10';
        if (code) {
          const c = codeBy[code];
          discount = Math.round(subtotal * c.percent / 100);
          if (c.maxOff) discount = Math.min(discount, c.maxOff);
        }
      }
      let total = subtotal + travelFee - discount;
      let pkg = null;
      if (o && pkgByOffering[o.id]) {
        pkg = activePackage(cu, o.id, createdAt);
        if (!pkg && chance(0.09)) {
          const plan = pkgByOffering[o.id][0];
          const pm = pick(['applePay', 'mada', 'card', 'stcPay']);
          pkg = {
            id: 'PK-' + (5001 + packagesSold.length), planId: plan.id, offering: o.id, providerId: p.id, customerId: cu.id,
            boughtAt: createdAt - int(2, 8) * MIN, expiresAt: createdAt + plan.validDays * DAY, visits: plan.visits,
            price: plan.price, method: pm, used: [], cancelledAt: null,
          };
          packagesSold.push(pkg);
        }
      }
      let method, walletPaid;
      if (pkg) { method = 'package'; walletPaid = 0; total = 0; discount = 0; code = null; }
      else ({ method, walletPaid } = chooseMethod(cu, total, createdAt));

      const slotStart = slotFor(createdAt, p);
      const id = 'O-' + (++oseq);
      const order = {
        id, number: 'XX-' + (100000 + oseq * 3 + int(0, 2)), createdAt, customerId: cu.id, providerId: p.id,
        serviceId: s.id, categoryId: s.cat, offeringId: o ? o.id : null, lines,
        slot: { start: slotStart, end: slotStart + 2 * H },
        address: { city: cu.city, district: chance(0.82) ? cu.district : wpick(CITY[cu.city].districts, CITY[cu.city].w) },
        subtotal, travelFee, discount, code, total, vat: total - Math.round(total * 100 / 115),
        method, walletPaid, gatewayPaid: total - walletPaid, payment: 'paid', status: 'pending', events: [],
        cancel: null, review: null, workerId: null, eta: null, arrivedAt: null, extras: [], photos: { before: 0, after: 0 },
        messages: 0, quoteId: given ? given.quoteId : null, packageId: pkg ? pkg.id : null, notes: [], jobId: null, delay: null,
      };
      if (walletPaid) entry(cu.id, 'payment', -walletPaid, createdAt + 1 * MIN, { orderId: id });
      if (pkg) pkg.used.push(id);
      if (s.cat === 'cars' && !cu.vehicles && chance(0.7)) cu.vehicles = 1;
      lifecycle(order, p, s, cu, minutes ?? s.dur ?? 90, pkg);
      orders.push(order);
      cu.orderIds.push(id);
      if (!cu.firstOrderAt) {
        cu.firstOrderAt = createdAt;
        if (cu.invitedBy) entry(cu.invitedBy, 'referral', P.referralInviter, createdAt + 5 * MIN, { note: cu.name.split(' ')[0] });
      }
      cu.lastOffering = o ? o.id : cu.lastOffering;
      cu.lastActive = Math.max(cu.lastActive, Math.min(createdAt, now));
      return order;
    }

    function lifecycle(o, p, s, cu, durMin, pkg) {
      const t0 = o.createdAt;
      const start = o.slot.start;
      const isPkg = o.method === 'package';
      const confirmAt = Math.min(t0 + clamp(lognorm(12, 1), 1, 300) * MIN, start - 20 * MIN);
      let outcome = wpick(['done', 'custCancel', 'provCancel', 'noShow', 'provNoShow'], [0.865, 0.08, 0.022, 0.014, 0.004]);
      let askAt = null, resolveAt = null;
      if (chance(0.045) && start - confirmAt > 4 * H) {
        askAt = confirmAt + between(10 * MIN, Math.min(start - confirmAt - 3 * H, 12 * H));
        resolveAt = askAt + clamp(lognorm(6, 0.8), 0.3, 30) * H;
        if (chance(0.3)) outcome = 'custCancelAsked';
      }
      let reschedFrom = null, reschedAt = null;
      if (!askAt && chance(0.06) && start - DAY >= t0 + 3 * H) { reschedFrom = start - DAY; reschedAt = between(t0 + 5 * MIN, reschedFrom - 2 * H); }
      if (askAt && outcome !== 'custCancelAsked') { reschedFrom = start - DAY; reschedAt = resolveAt; }

      let cancelAt = null, cancelBy = null, reason = null;
      if (outcome === 'custCancel') { cancelAt = between(t0 + 5 * MIN, start - 5 * MIN); cancelBy = 'customer'; reason = wpick(['changedMind', 'wrongTime', 'wrongAddress', 'foundAnother', 'price', 'other'], [0.3, 0.27, 0.06, 0.12, 0.15, 0.1]); }
      if (outcome === 'custCancelAsked') { cancelAt = resolveAt; cancelBy = 'customer'; reason = 'providerAsked'; }
      if (outcome === 'provCancel') { cancelAt = between(confirmAt + 10 * MIN, Math.max(confirmAt + 11 * MIN, start - H)); cancelBy = 'provider'; reason = 'providerCancelled'; }
      if (outcome === 'provNoShow') { cancelAt = start + 45 * MIN; cancelBy = 'system'; reason = 'providerNoShow'; }

      // The visit, for the orders that reach it.
      const visit = outcome === 'done' || outcome === 'noShow' || outcome === 'provNoShow';
      const worker = outcome === 'provNoShow' ? null : chooseWorker(o.providerId, o.address.city, o.categoryId, start);
      let assignAt = Math.max(confirmAt + int(1, 20) * MIN, start - between(2, 22) * H);
      assignAt = Math.min(assignAt, start - 30 * MIN);
      if (assignAt < confirmAt) assignAt = confirmAt + MIN;
      const r = R();
      const delay = r < 0.7 ? between(-12, 4) : r < 0.88 ? between(5, 19) : r < 0.97 ? between(20, 35) : between(36, 55);
      const transport = worker ? worker.transport : 'self';
      const arriveAt = start + delay * MIN;
      const setOffAt = transport === 'self' ? start - between(25, 70) * MIN : null;
      const wayAt = setOffAt ?? arriveAt - between(15, 35) * MIN;
      const lateAt = delay >= 10 && chance(0.7) ? Math.max(wayAt + MIN, start - between(5, 20) * MIN) : null;
      const lateStep = [10, 20, 30, 45].find(x => x >= delay) || 45;
      const beforeAt = arriveAt + between(1, 4) * MIN, beforeN = int(1, 3);
      const startedAt = outcome === 'noShow' ? Infinity : beforeAt + between(0.5, 3) * MIN;
      let extra = null;
      if (outcome === 'done' && chance(0.085)) {
        const ex = EXTRAS[o.categoryId] || EXTRA_FALLBACK;
        const askX = startedAt + durMin * between(0.15, 0.5) * MIN;
        const decX = askX + clamp(lognorm(6, 0.6), 1, 40) * MIN;
        extra = { title: ex[0], price: Math.round(ex[1] * between(0.8, 1.3) / 500) * 500, minutes: ex[2], at: askX, decidedAt: decX, approve: chance(0.66) };
      }
      const finishedAt = outcome === 'done' ? startedAt + durMin * between(0.85, 1.15) * MIN + (extra && extra.approve ? extra.minutes * MIN : 0) : null;
      const afterAt = finishedAt ? finishedAt - between(1, 3) * MIN : null, afterN = int(1, 4);
      if (outcome === 'noShow') { cancelAt = arriveAt + between(15, 25) * MIN; cancelBy = 'provider'; reason = 'noShow'; }
      const calls = outcome === 'noShow' ? int(1, 3) : delay > 15 ? int(1, 2) : chance(0.25) ? 1 : 0;
      let fieldIssue = null;
      if (outcome === 'done') {
        const k = wpick(['none', 'wrongAddress', 'noAccess', 'offPlatform', 'unsafe', 'other'], [0.975, 0.01, 0.005, 0.004, 0.001, 0.005]);
        if (k !== 'none') fieldIssue = { kind: k, at: arriveAt + between(-10, 20) * MIN, note: k === 'other' ? 'الكهرباء مقطوعة في الموقع.' : '' };
      }
      if (outcome === 'noShow') fieldIssue = { kind: 'noShow', at: cancelAt, note: '' };

      /* --- the customer's order --- */
      const ev = [];
      const add = (kind, at, by, extraFields = {}) => { if (at != null && at <= now) ev.push({ kind, at, by, ...extraFields }); };
      add('placed', t0, 'customer');
      if (o.total > 0 || isPkg) add('paid', t0 + between(0.3, 3) * MIN, 'system', { amount: o.total });
      add('status', confirmAt, 'provider', { status: 'confirmed' });
      if (reschedFrom && reschedAt) add('rescheduled', reschedAt, 'customer', { from: reschedFrom, to: start });
      if (askAt) add('status', askAt, 'provider', { status: 'needsAction' });

      const before = at => cancelAt == null || at < cancelAt;
      const wasAssigned = worker && (visit || (cancelAt && assignAt < cancelAt));
      if (wasAssigned && before(assignAt)) add('assigned', assignAt, 'provider', { note: worker.name });
      if (visit && outcome !== 'provNoShow') {
        if (before(wayAt)) add('status', wayAt, 'provider', { status: 'onTheWay' });
        add('arrived', arriveAt, 'provider');
        if (outcome === 'done') {
          add('photos', beforeAt, 'provider', { note: 'before', amount: beforeN });
          add('status', startedAt, 'provider', { status: 'inProgress' });
          if (extra) {
            add('extraAsked', extra.at, 'provider', { note: extra.title, amount: extra.price });
            add(extra.approve ? 'extraApproved' : 'extraDeclined', extra.decidedAt, 'customer', { note: extra.title, amount: extra.price });
          }
          add('photos', afterAt, 'provider', { note: 'after', amount: afterN });
          add('status', finishedAt, 'provider', { status: 'completed' });
        }
      }
      // Cancellation and refund (BR-C13): the late fee is kept inside the reschedule window.
      let fee = 0;
      if (cancelAt) {
        if ((cancelBy === 'customer' && reason !== 'providerAsked' && start - cancelAt < p.rescheduleHours * H) || reason === 'noShow') fee = Math.min(p.lateCancelFee, o.total);
        const refund = o.total - fee;
        o.cancel = { at: cancelAt, by: cancelBy, reason, fee, refund };
        add('cancelled', cancelAt, cancelBy, { note: reason });
        if (cancelAt <= now) {
          const refundAt = cancelAt + clamp(lognorm(4, 1), 0.05, 60) * H;
          const walletBack = Math.min(o.walletPaid, refund);
          if (walletBack) entry(cu.id, 'refund', walletBack, cancelAt + MIN, { orderId: o.id });
          if (refund > 0) {
            if (refundAt <= now || refund - walletBack <= 0) { add('refunded', Math.min(refundAt, now), 'system', { amount: refund }); o.payment = fee ? 'partlyRefunded' : 'refunded'; o.refundedAt = Math.min(refundAt, now); }
            else o.payment = 'refundPending';
          }
          if (pkg && start - cancelAt >= p.rescheduleHours * H) pkg.used = pkg.used.filter(x => x !== o.id);
        }
      }

      // Status now.
      let status;
      if (cancelAt && cancelAt <= now) status = 'cancelled';
      else if (now < confirmAt) status = 'pending';
      else if (askAt && now >= askAt && now < resolveAt) status = 'needsAction';
      else if (now < wayAt || !visit || outcome === 'provNoShow') status = 'confirmed';
      else if (now < startedAt) status = 'onTheWay';
      else if (finishedAt && now < finishedAt) status = 'inProgress';
      else if (finishedAt) status = 'completed';
      else status = 'onTheWay';
      o.status = status;
      o.events = ev;
      o.plan = { confirmAt, assignAt, wayAt, arriveAt, startedAt, finishedAt, cancelAt, askAt, resolveAt };
      o.delay = visit && arriveAt <= now && outcome !== 'provNoShow' ? delay : null;
      o.arrivedAt = arriveAt <= now && visit && outcome !== 'provNoShow' && before(arriveAt) ? arriveAt : null;
      o.eta = setOffAt && setOffAt <= now && now < arriveAt ? start + Math.max(0, delay - between(-3, 3)) * MIN : null;
      o.photos = { before: beforeAt <= now && outcome === 'done' ? beforeN : 0, after: afterAt && afterAt <= now ? afterN : 0 };
      if (extra && extra.at <= now) {
        o.extras.push({
          title: extra.title, price: extra.price, minutes: extra.minutes, at: extra.at,
          state: extra.decidedAt <= now ? (extra.approve ? 'approved' : 'declined') : 'pending',
          decidedAt: extra.decidedAt <= now ? extra.decidedAt : null, method: o.method === 'package' ? 'applePay' : o.method,
        });
      }
      o.messages = Math.min(ev.length, int(0, outcome === 'done' ? 5 : 3));

      // The review (BR-C11): provider and service apart, only after the visit is done.
      if (finishedAt && finishedAt <= now && chance(0.63)) {
        const at = finishedAt + clamp(lognorm(2, 1.2), 0.1, 96) * H;
        if (at <= now) {
          const base = (p.rating ? p.rating[0] : 4.4) - 0.1;
          const stars = clamp(Math.round(base + normal() * 0.75 - (delay >= 20 ? 0.9 : 0) - (extra && !extra.approve ? 0.2 : 0)), 1, 5);
          const serviceStars = clamp(stars + (chance(0.25) ? (chance(0.5) ? 1 : -1) : 0), 1, 5);
          const tags = [];
          if (stars >= 4) {
            const good = ['quality', 'polite', 'clean', 'value'];
            if (delay < 10) good.push('onTime', 'onTime');
            for (let i = int(1, 3); i > 0; i--) { const t = pick(good); if (!tags.includes(t)) tags.push(t); }
          } else {
            if (delay >= 10) tags.push('late');
            if (stars <= 2 && chance(0.55)) tags.push('incomplete');
            if (!tags.length) tags.push(pick(['quality', 'value']));
          }
          const comment = chance(0.32) ? (stars >= 4 ? pick(COMMENTS_GOOD) : pick(COMMENTS_BAD)) : '';
          o.review = { stars, serviceStars, tags, comment, at, hidden: false };
          add('rated', at, 'customer', { amount: stars });
          o.events = ev;
        }
      }
      // Loyalty stamps: one per completed order with a provider; every 5 → the reward.
      if (finishedAt && finishedAt <= now) {
        cu.stamps[p.id] = (cu.stamps[p.id] || 0) + 1;
        if (cu.stamps[p.id] % P.stampsPerReward === 0) entry(cu.id, 'loyalty', P.stampReward, finishedAt + MIN, { note: p.ar });
      }

      /* --- the worker's job --- */
      if (wasAssigned && assignAt <= now) {
        const jev = [];
        const jadd = (kind, at, by, extraFields = {}) => { if (at != null && at <= now) jev.push({ kind, at, by, ...extraFields }); };
        jadd('assigned', assignAt, 'manager');
        if (reschedFrom && reschedAt && reschedAt > assignAt) jadd('rescheduled', reschedAt, 'customer');
        if (visit) {
          if (setOffAt && before(setOffAt)) jadd('setOff', setOffAt, 'worker');
          if (lateAt) jadd('late', lateAt, 'worker', { amount: lateStep });
          for (let i = 0; i < calls; i++) jadd('called', arriveAt + (i * 4 - 2) * MIN, 'worker');
          jadd('arrived', arriveAt, 'worker');
          if (fieldIssue) jadd('issue', fieldIssue.at, 'worker', { note: fieldIssue.kind });
          if (outcome === 'done') {
            jadd('photos', beforeAt, 'worker', { note: 'before', amount: beforeN });
            jadd('started', startedAt, 'worker');
            if (extra) {
              jadd('extraAsked', extra.at, 'worker', { note: extra.title, amount: extra.price });
              jadd(extra.approve ? 'extraApproved' : 'extraDeclined', extra.decidedAt, 'customer');
            }
            jadd('photos', afterAt, 'worker', { note: 'after', amount: afterN });
            jadd('finished', finishedAt, 'worker');
          }
        }
        if (cancelAt && reason !== 'noShow') jadd('cancelled', cancelAt, cancelBy === 'provider' ? 'manager' : 'customer');
        if (o.review) jadd('reviewed', o.review.at, 'customer', { amount: o.review.stars });
        let jst;
        if (cancelAt && cancelAt <= now) jst = reason === 'noShow' ? 'failed' : 'cancelled';
        else if (setOffAt && now < setOffAt) jst = 'assigned';
        else if (!setOffAt && now < arriveAt) jst = 'assigned';
        else if (now < arriveAt) jst = 'onTheWay';
        else if (now < startedAt) jst = 'arrived';
        else if (finishedAt && now < finishedAt) jst = 'working';
        else if (finishedAt) jst = 'completed';
        else jst = 'arrived';
        const job = {
          id: 'J-' + o.number, number: o.number, orderId: o.id, workerId: worker.id, providerId: o.providerId,
          kind: o.categoryId, title: s.ar, photo: s.photo, customer: cu.name.split(' ')[0],
          address: { city: o.address.city, district: o.address.district }, start, end: start + durMin * MIN,
          transport, items: o.lines[0].options, answers: [], note: '', status: jst, seen: true, events: jev,
          photos: o.photos, extras: o.extras, issue: fieldIssue && fieldIssue.at <= now ? fieldIssue : null,
          review: o.review, calls: jev.filter(e => e.kind === 'called').length, messages: o.messages,
          cancelReason: cancelAt && cancelAt <= now ? reason : '', delay: o.delay, source: 'demo',
          startedAt: startedAt <= now ? startedAt : null, finishedAt: finishedAt && finishedAt <= now ? finishedAt : null,
        };
        jobs.push(job);
        o.jobId = job.id;
        o.workerId = worker.id;
      }

      /* --- support tickets this order leads to (demo rates) --- */
      const ticket = (topic, at, urgent = false) => {
        if (at > now) return;
        tickets.push({ id: 'T-' + (++tseq), number: 'SR-' + (30000 + tseq), topic, orderId: o.id, customerId: cu.id, body: pick(TICKET_BODY[topic]), at, urgent, callWindow: chance(0.18) ? pick(['soon', 'evening', 'tomorrow']) : null });
      };
      if (o.review && o.review.stars <= 2 && chance(0.35)) ticket('provider', o.review.at + between(5, 90) * MIN);
      if (delay >= 20 && visit && chance(0.06)) ticket('order', start + between(5, 25) * MIN, true);
      if (o.cancel && o.cancel.fee && chance(0.12)) ticket('payment', o.cancel.at + between(10, 300) * MIN);
      if (o.payment === 'refundPending' && chance(0.2)) ticket('payment', o.cancel.at + between(2, 20) * H);
      if (o.status === 'pending' && now - t0 > 40 * MIN && chance(0.2)) ticket('order', t0 + between(40, 90) * MIN);
      if (outcome === 'done' && chance(0.007)) ticket('warranty', (finishedAt || start) + between(1, 9) * DAY);
      if (outcome === 'done' && chance(0.0025) && finishedAt && finishedAt <= now) reports.push({ id: 'RP-' + (reports.length + 1), orderId: o.id, customerId: cu.id, providerId: o.providerId, reason: wpick(['offPlatform', 'contact', 'abuse', 'other'], [0.4, 0.35, 0.15, 0.1]), at: Math.min(now, start + between(-60, 120) * MIN), status: 'new' });
    }

    /* ---------- the daily loop ---------- */
    const daily = [];
    for (let di = 0; di < HISTORY; di++) {
      const d0 = start0 + di * DAY;
      const wd = new Date(d0).getUTCDay();
      // Sign-ups.
      const nSign = di === 0 ? 60 : Math.round((6 + 0.1 * di) * WEEK_W[wd] * between(0.8, 1.2));
      const signTimes = Array.from({ length: nSign }, () => d0 + wpick([...HOUR_W.keys()], HOUR_W) * H + int(0, 59) * MIN).filter(t => t <= now).sort((a, b) => a - b);
      for (const t of signTimes) newCustomer(t);
      fresh = fresh.filter(i => customers[i].createdAt > d0 - 3 * DAY && !customers[i].firstOrderAt);

      // Orders.
      const v = Math.round((14 + 0.62 * di) * WEEK_W[wd] * between(0.88, 1.12));
      const times = Array.from({ length: v }, () => d0 + wpick([...HOUR_W.keys()], HOUR_W) * H + int(0, 59) * MIN).filter(t => t <= now).sort((a, b) => a - b);
      const day = { d0, orders: 0, byCat: {}, payFail: { declined: 0, failed: 0, cancelled: 0 }, guestShare: between(0.3, 0.38) };
      for (const t of times) {
        let cu;
        if (fresh.length && chance(0.25)) { const k = int(0, fresh.length - 1); cu = customers[fresh[k]]; fresh.splice(k, 1); }
        else cu = customers[pool[int(0, pool.length - 1)]];
        if (!cu || cu.createdAt > t) continue;
        const o = placeOrder(cu, t);
        if (o) { day.orders++; day.byCat[o.categoryId] = (day.byCat[o.categoryId] || 0) + 1; }
      }
      // Payment attempts that failed (PayOutcome): declined, failed, cancelled at the gateway.
      const fails = Math.round(day.orders * between(0.055, 0.085));
      for (let i = 0; i < fails; i++) day.payFail[wpick(['declined', 'failed', 'cancelled'], [0.58, 0.27, 0.15])]++;

      // Quote requests (PRD 7.28).
      const nq = Math.round((2 + di * 0.025) * between(0.6, 1.4));
      for (let i = 0; i < nq; i++) {
        const at = d0 + int(8, 23) * H + int(0, 59) * MIN;
        if (at > now) continue;
        const cu = customers[pool[int(0, pool.length - 1)]];
        if (!cu || cu.createdAt > at) continue;
        const cid = wpick(['home', 'cars', 'offices', 'fashion'], [0.62, 0.18, 0.08, 0.12]);
        const svcs = (svcByCat[cid] || []).filter(x => (offBySvc[x.id] || []).length);
        const s = pick(svcs);
        const base = Math.min(...offBySvc[s.id].map(x => x.startPrice).filter(x => x > 0), 20000) || 20000;
        const provs = [...new Set(C.offerings.filter(x => svc[x.service].cat === cid).map(x => x.provider))].filter(pid => covers(prov[pid], cu.city));
        const q = {
          id: 'Q-' + (7001 + quotes.length), number: 'RQ-' + (7001 + quotes.length), createdAt: at, customerId: cu.id, categoryId: cid, serviceId: s.id,
          description: pick(QUOTE_TEXT[cid]), city: cu.city, district: cu.district,
          budget: chance(0.55) ? Math.round(base * between(0.7, 1.6) / 5000) * 5000 : null,
          preferredDay: chance(0.6) ? dayStart(at) + int(1, 6) * DAY : null, offers: [], stage: 'waiting', orderId: null,
        };
        const nOffers = Math.min(provs.length, wpick([0, 1, 2, 3], [0.12, 0.3, 0.35, 0.23]));
        const ps = [...provs].sort(() => R() - 0.5).slice(0, nOffers);
        ps.forEach((pid, k) => {
          const sc = SCOPES[k % 3];
          const oat = at + clamp(lognorm(3, 0.8), 0.3, 40) * H;
          if (oat <= now) q.offers.push({ providerId: pid, price: Math.round(base * sc.factor * between(0.9, 1.15) / 500) * 500, warrantyDays: sc.warranty, at: oat, validUntil: oat + 48 * H, earliest: dayStart(oat) + (sc.later + 1) * DAY + 10 * H, minutes: s.dur || 120 });
        });
        const open = q.offers.filter(x => x.validUntil > now);
        if (chance(0.08) && now - at > 6 * H) { q.stage = 'cancelled'; q.closedAt = at + between(2, 30) * H; }
        else if (q.offers.length && chance(0.38)) {
          const best = q.offers.reduce((a, b) => (b.price < a.price ? b : a));
          const acceptAt = best.at + clamp(lognorm(5, 0.9), 0.2, 47) * H;
          if (acceptAt <= now) {
            q.stage = 'accepted'; q.acceptedAt = acceptAt; best.accepted = true;
            const order = placeOrder(cu, acceptAt, { provider: best.providerId, service: s.id, price: best.price, quoteId: q.id });
            if (order) q.orderId = order.id;
          } else q.stage = open.length ? 'offers' : 'noOffers';
        } else q.stage = open.length ? 'offers' : q.offers.length ? 'noOffers' : (now - at > 72 * H ? 'noOffers' : 'waiting');
        quotes.push(q);
      }

      // Wallet top-ups, gift cards, withdrawals.
      for (let i = Math.round(between(0.2, 1.4) + di * 0.006); i > 0; i--) {
        const at = d0 + int(8, 23) * H + int(0, 59) * MIN;
        const cu = customers[pool[int(0, pool.length - 1)]];
        if (cu && cu.createdAt < at) entry(cu.id, 'topUp', pick(P.topUpAmounts), at, { method: pick(['applePay', 'mada', 'card', 'stcPay']) });
      }
      if (chance(0.25 + di * 0.004)) {
        const at = d0 + int(9, 23) * H + int(0, 59) * MIN;
        const buyer = customers[pool[int(0, pool.length - 1)]];
        if (buyer && at <= now && buyer.createdAt < at) {
          const amount = chance(0.85) ? pick(P.giftAmounts) : Math.round(between(P.giftMin, P.giftMax / 4) / 1000) * 1000;
          const g = {
            id: 'G-' + (gifts.length + 1), code: `GIFT-${digits(4)}-${digits(4)}`, buyerId: buyer.id, amount, boughtAt: at,
            design: pick(['عيد', 'تهنئة', 'شكراً', 'منزل جديد', 'عامة']), to: pick(FEMALE.concat(MALE)),
            expiresAt: at + P.giftValidMonths * 30 * DAY, status: 'waiting', redeemedBy: null, redeemedAt: null,
            method: chance(0.15) && walletAt(buyer.id, at) >= amount ? 'wallet' : pick(['applePay', 'mada', 'card']),
          };
          if (g.method === 'wallet') entry(buyer.id, 'giftBought', -amount, at, { note: g.code });
          if (chance(0.72)) {
            const rAt = at + clamp(lognorm(1.5, 1), 0.05, 40) * DAY;
            const rc = customers[int(0, customers.length - 1)];
            if (rAt <= now && rc.id !== buyer.id) { g.status = 'added'; g.redeemedBy = rc.id; g.redeemedAt = rAt; entry(rc.id, 'giftCard', amount, rAt, { note: g.code }); }
          }
          if (g.status === 'waiting' && g.expiresAt <= now) g.status = 'expired';
          gifts.push(g);
        }
      }
      if (chance(0.15 + di * 0.002)) {
        const at = d0 + int(9, 22) * H;
        for (let tries = 0; tries < 12 && at <= now; tries++) {
          const cu = customers[int(0, customers.length - 1)];
          const have = walletAt(cu.id, at);
          if (have >= P.withdrawMin) {
            const amount = Math.floor(have / 1000) * 1000;
            const e = entry(cu.id, 'withdrawal', -amount, at, { note: 'SA•• •••• •••• ' + digits(4) });
            const state = now - at < 2.5 * DAY && chance(0.7) ? 'review' : 'sent';
            withdrawals.push({ id: 'WD-' + (withdrawals.length + 1), customerId: cu.id, amount, at, state, sentAt: state === 'sent' ? at + between(1, 3) * DAY : null, entryId: e && e.id, iban: e && e.note });
            if (e) e.withdrawal = state;
            break;
          }
        }
      }

      // The store (PRD 7.26).
      const nStore = Math.round((1.5 + di * 0.025) * between(0.5, 1.5));
      for (let i = 0; i < nStore; i++) {
        const at = d0 + wpick([...HOUR_W.keys()], HOUR_W) * H + int(0, 59) * MIN;
        if (at > now) continue;
        const cu = customers[pool[int(0, pool.length - 1)]];
        if (!cu || cu.createdAt > at) continue;
        const inStock = C.products.filter(x => x.stock > 0);
        const lines = [];
        for (let k = wpick([1, 2, 3], [0.55, 0.32, 0.13]); k > 0; k--) {
          const pr = pick(inStock);
          if (lines.some(l => l.productId === pr.id)) continue;
          lines.push({ productId: pr.id, name: pr.ar, qty: wpick([1, 2], [0.8, 0.2]), unit: pr.price, returnDays: pr.returnDays });
        }
        const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0);
        const fee = subtotal >= C.store.freeFrom ? 0 : C.store.deliveryFee;
        const [dmin, dmax] = C.store.deliveryDays[cu.city] || [2, 4];
        const shipAt = at + between(4, 20) * H, deliverAt = dayStart(at) + int(dmin, dmax) * DAY + int(10, 21) * H;
        const so = { id: 'S-' + (storeOrders.length + 1), number: 'XS-' + (60001 + storeOrders.length), customerId: cu.id, at, lines, subtotal, deliveryFee: fee, total: subtotal + fee, city: cu.city, method: pick(['applePay', 'mada', 'card', 'stcPay']), status: 'placed', shippedAt: null, deliveredAt: null, returnReason: null };
        if (chance(0.03)) { const cAt = at + between(0.3, 3) * H; if (cAt <= now) { so.status = 'cancelled'; so.cancelledAt = cAt; } }
        if (so.status === 'placed') {
          if (shipAt <= now) { so.status = 'shipped'; so.shippedAt = shipAt; }
          if (deliverAt <= now) { so.status = 'delivered'; so.deliveredAt = deliverAt; }
          if (so.status === 'delivered' && chance(0.04)) {
            const reason = wpick(['damaged', 'wrong', 'unwanted'], [0.35, 0.2, 0.45]);
            const can = reason !== 'unwanted' || lines.every(l => l.returnDays > 0);
            const rAt = deliverAt + between(0.2, 4) * DAY;
            if (can && rAt <= now) { so.returnReason = reason; so.returnAt = rAt; so.status = now - rAt < 2 * DAY ? 'returnRequested' : 'returned'; }
          }
        }
        storeOrders.push(so);
      }

      // Tickets not about an order: the app, the account, anything else.
      for (let i = Math.round(between(0, 1.2) + di * 0.015); i > 0; i--) {
        const at = d0 + int(8, 23) * H + int(0, 59) * MIN;
        const cu = customers[int(0, customers.length - 1)];
        if (at <= now && cu.createdAt < at) {
          const topic = wpick(['app', 'account', 'other', 'payment'], [0.35, 0.35, 0.15, 0.15]);
          tickets.push({ id: 'T-' + (++tseq), number: 'SR-' + (30000 + tseq), topic, orderId: null, customerId: cu.id, body: pick(TICKET_BODY[topic]), at, urgent: false, callWindow: chance(0.15) ? pick(['soon', 'evening', 'tomorrow']) : null });
        }
      }
      daily.push(day);
    }

    // The funnel (PRD §13 events), from the orders each section really got that day.
    for (const d of daily) {
      let views = 0;
      for (const [k, v] of Object.entries(d.byCat)) views += v / (CAT_CONV[k] || 0.05);
      views = Math.round(views * between(0.95, 1.05));
      const checkout = Math.round(d.orders / between(0.76, 0.8));
      const cart = Math.round(checkout / between(0.68, 0.74));
      const schedule = Math.round(cart / between(0.63, 0.69));
      const options = Math.max(schedule, Math.round(views * between(0.5, 0.56)));
      const home = Math.round(views / between(0.55, 0.61));
      d.funnel = {
        home_viewed: home, search_started: Math.round(home * between(0.33, 0.39)), category_selected: Math.round(home * between(0.62, 0.68)),
        service_viewed: views, option_selected: options, schedule_opened: schedule, cart_viewed: cart, checkout_started: checkout,
        payment_succeeded: d.orders, minimum_order_warning_shown: Math.round(cart * between(0.04, 0.07)),
        discount_rejected: Math.round(checkout * between(0.01, 0.025)), schedule_unavailable: Math.round(schedule * between(0.05, 0.09)),
      };
      d.byCatViews = Object.fromEntries(Object.entries(d.byCat).map(([k, v]) => [k, Math.round(v / (CAT_CONV[k] || 0.05))]));
    }

    // Ticket handling: the status column is the dashboard's own (the app keeps no status).
    for (const t of tickets) {
      const fr = t.at + clamp(lognorm(t.urgent ? 10 : 50, 1), 2, 24 * 60) * MIN;
      const rs = fr + clamp(lognorm(t.urgent ? 3 : 26, 0.9), 0.2, 140) * H;
      t.firstReplyAt = fr <= now ? fr : null;
      t.resolvedAt = rs <= now ? rs : null;
      t.status = t.resolvedAt ? 'resolved' : t.firstReplyAt ? 'open' : 'new';
      t.notes = [];
      if (t.firstReplyAt) t.notes.push({ by: 'support', at: fr, text: 'وصلتنا رسالتك ونراجعها الآن.' });
      if (t.resolvedAt) t.notes.push({ by: 'support', at: rs, text: t.topic === 'payment' ? 'راجعنا الدفع وأرسلنا الاسترداد.' : 'تواصلنا مع المزود وحُلّت المشكلة.' });
      t.reopened = !!t.resolvedAt && chance(0.06);
    }
    tickets.sort((a, b) => a.at - b.at);
    for (const r of reports) if (now - r.at > 2 * DAY) r.status = 'reviewed';

    // Past campaigns the push log starts with (demo).
    const campaigns = [
      [62, 'all', 'خصم الإطلاق', 'استخدم XX10 واحصل على خصم 10% على أول طلب.'],
      [41, 'marketing', 'غسيل سيارتك عند باب البيت', 'احجز غسيلاً متنقلاً اليوم، ونصل في موعدك.'],
      [27, 'inactive', 'اشتقنا لك', 'لديك خصم 15% على خدمات المنزل بكود HOME15.'],
      [13, 'workers', 'تذكير: صورة قبل وبعد', 'لا تُغلق المهمة بلا صورة «بعد». الإغلاق بثلاثة بنود تأكيد.'],
      [5, 'marketing', 'باقة الغسيل الشهرية', '4 غسلات بسعر أقل 15%. صالحة 35 يوماً.'],
    ].map(([d, audience, title, body], i) => ({ id: 'PUSH-' + (i + 1), at: today0 - d * DAY + 18 * H, audience, title, body, demo: true }));

    for (const j of seededJobs) jobs.push(j);
    jobs.sort((a, b) => a.start - b.start);

    const db = {
      now, today0, start0, history: HISTORY, real: { catalog: C, worker: WK },
      cat, sub, svc, prov, off, provCats, CITIES, WORKER_APP, workerAppName: WK.provider,
      customers, orders, jobs, workers, teams, tickets, reports, quotes, packagesSold, wallet, gifts, withdrawals, storeOrders, daily, campaigns,
      codes: C.codes.map(c => ({ ...c, source: 'app' })),
    };
    index(db);
    applyOverrides(db, XD.store.read());
    return db;
  }

  /** Lookups every page needs. */
  function index(db) {
    db.customerBy = Object.fromEntries(db.customers.map(c => [c.id, c]));
    db.orderBy = Object.fromEntries(db.orders.map(o => [o.id, o]));
    db.jobBy = Object.fromEntries(db.jobs.map(j => [j.id, j]));
    db.workerBy = Object.fromEntries(db.workers.map(w => [w.id, w]));
    db.ticketBy = Object.fromEntries(db.tickets.map(t => [t.id, t]));
    db.balance = {};
    for (const e of db.wallet) db.balance[e.customerId] = (db.balance[e.customerId] || 0) + e.amount;
    db.providerName = id => (id === db.WORKER_APP ? db.workerAppName : db.prov[id] ? db.prov[id].ar : id);
  }

  /** What the dashboard changed, on top of the source: kept in this browser (XD.store). */
  function applyOverrides(db, ov) {
    db.ov = ov;
    for (const [id, ch] of Object.entries(ov.orders)) {
      const o = db.orderBy[id];
      if (!o) continue;
      if (ch.status) o.status = ch.status;
      if (ch.payment) o.payment = ch.payment;
      if (ch.cancel) o.cancel = ch.cancel;
      if (ch.workerId) {
        o.workerId = ch.workerId;
        const j = db.jobBy[o.jobId];
        if (j) j.workerId = ch.workerId;
        else {
          // Assigned for the first time by the dashboard: its job starts at that moment.
          const made = XD.jobFor(db, o, ch.workerId);
          const a = (ch.events || []).filter(e => e.kind === 'assigned').pop();
          if (a) made.events[0].at = a.at;
        }
      }
      if (ch.jobStatus && db.jobBy[o.jobId]) db.jobBy[o.jobId].status = ch.jobStatus;
      for (const e of ch.events || []) o.events.push(e);
      o.notes = (o.notes || []).concat(ch.notes || []);
      o.touched = true;
    }
    for (const [id, ch] of Object.entries(ov.tickets)) {
      const t = db.ticketBy[id];
      if (!t) continue;
      if (ch.status) t.status = ch.status;
      t.notes = t.notes.concat(ch.notes || []);
      t.touched = true;
    }
    for (const [oid, ch] of Object.entries(ov.reviews)) { const o = db.orderBy[oid]; if (o && o.review) o.review.hidden = !!ch.hidden; }
    for (const [id, ch] of Object.entries(ov.workers)) { const w = db.workerBy[id]; if (w && 'onDuty' in ch) w.onDuty = ch.onDuty; }
    for (const [id, ch] of Object.entries(ov.offerings)) { const o = db.off[id]; if (o) Object.assign(o, ch); }
    for (const c of ov.newCodes) db.codes.push({ ...c, source: 'panel' });
    for (const c of db.codes) if (ov.codes[c.code]) Object.assign(c, ov.codes[c.code]);
    for (const [id, ch] of Object.entries(ov.withdrawals)) { const w = db.withdrawals.find(x => x.id === id); if (w) Object.assign(w, ch); }
    for (const [id, ch] of Object.entries(ov.storeOrders)) { const s = db.storeOrders.find(x => x.id === id); if (s) Object.assign(s, ch); }
    db.pushLog = db.campaigns.concat(ov.push).sort((a, b) => b.at - a.at);
    db.panelLog = ov.log.slice().reverse();
  }

  XD.source = { build, HISTORY, KEY };
})();
