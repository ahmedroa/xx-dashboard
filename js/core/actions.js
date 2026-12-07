// What the dashboard can change, and exactly what each change writes.
//
// With no server, a change is kept in this browser (localStorage, XD.store) and laid over the
// source on every load: the page behaves as it will with the server, and nothing leaves the
// machine. Every change is written to the dashboard's own log (Settings → the panel's log),
// and "erase what the dashboard changed" there takes all of it back.
//
// When the server exists, each function here becomes one request; the pages don't change.
(function () {
  const XD = window.XD;
  const { nowWall } = XD.f;

  function save(db, text) {
    db.ov.log.push({ at: nowWall(), text });
    XD.store.write(db.ov);
    db.panelLog = db.ov.log.slice().reverse();
  }
  const ovOrder = (db, id) => (db.ov.orders[id] = db.ov.orders[id] || { events: [], notes: [] });
  const ev = (o, ch, e) => { o.events.push(e); ch.events.push(e); };

  /** A job for an order the dashboard assigns for the first time. */
  function jobFor(db, o, workerId) {
    const s = db.svc[o.serviceId];
    const c = db.customerBy[o.customerId];
    const w = db.workerBy[workerId];
    const at = nowWall();
    const j = {
      id: 'J-' + o.number, number: o.number, orderId: o.id, workerId, providerId: o.providerId, kind: o.categoryId,
      title: s.ar, photo: s.photo, customer: c ? c.name.split(' ')[0] : '', address: { ...o.address },
      start: o.slot.start, end: o.slot.start + (s.dur || 90) * XD.f.MIN, transport: w ? w.transport : 'self',
      items: o.lines[0].options, answers: [], note: '', status: 'assigned', seen: false,
      events: [{ kind: 'assigned', at, by: 'manager' }], photos: { before: 0, after: 0 }, extras: [], issue: null,
      review: null, calls: 0, messages: 0, cancelReason: '', delay: null, source: 'panel',
    };
    db.jobs.push(j);
    db.jobBy[j.id] = j;
    o.jobId = j.id;
    return j;
  }
  XD.jobFor = jobFor;

  XD.act = {
    confirm(db, id) {
      const o = db.orderBy[id], ch = ovOrder(db, id);
      o.status = ch.status = 'confirmed';
      ev(o, ch, { kind: 'status', at: nowWall(), by: 'panel', status: 'confirmed' });
      save(db, `أكدت الطلب ${o.number}`);
    },
    assign(db, id, workerId) {
      const o = db.orderBy[id], ch = ovOrder(db, id), w = db.workerBy[workerId];
      const had = o.workerId;
      o.workerId = ch.workerId = workerId;
      if (o.jobId && db.jobBy[o.jobId]) { const j = db.jobBy[o.jobId]; j.workerId = workerId; j.events.push({ kind: 'assigned', at: nowWall(), by: 'manager' }); }
      else jobFor(db, o, workerId);
      ev(o, ch, { kind: 'assigned', at: nowWall(), by: 'panel', note: w.name });
      save(db, `${had ? 'أعدت إسناد' : 'أسندت'} الطلب ${o.number} إلى ${w.name}`);
    },
    askReschedule(db, id) {
      const o = db.orderBy[id], ch = ovOrder(db, id);
      o.status = ch.status = 'needsAction';
      ev(o, ch, { kind: 'status', at: nowWall(), by: 'panel', status: 'needsAction' });
      save(db, `طلبت من العميل موعداً جديداً للطلب ${o.number}`);
    },
    cancel(db, id, note) {
      const o = db.orderBy[id], ch = ovOrder(db, id);
      const at = nowWall();
      o.status = ch.status = 'cancelled';
      o.cancel = ch.cancel = { at, by: 'panel', reason: 'panel', fee: 0, refund: o.total, note };
      o.payment = ch.payment = o.gatewayPaid > 0 ? 'refundPending' : o.total > 0 ? 'refunded' : 'paid';
      ev(o, ch, { kind: 'cancelled', at, by: 'panel', note: 'panel' });
      if (o.jobId && db.jobBy[o.jobId]) { db.jobBy[o.jobId].status = ch.jobStatus = 'cancelled'; }
      save(db, `ألغيت الطلب ${o.number} باسترداد كامل${note ? ': ' + note : ''}`);
    },
    refundSent(db, id) {
      const o = db.orderBy[id], ch = ovOrder(db, id);
      o.payment = ch.payment = o.cancel && o.cancel.fee ? 'partlyRefunded' : 'refunded';
      ev(o, ch, { kind: 'refunded', at: nowWall(), by: 'panel', amount: o.cancel ? o.cancel.refund : o.total });
      save(db, `علّمت استرداد الطلب ${o.number} مُرسلاً`);
    },
    note(db, id, text) {
      const o = db.orderBy[id], ch = ovOrder(db, id);
      const n = { at: nowWall(), text };
      o.notes = (o.notes || []).concat(n);
      ch.notes.push(n);
      save(db, `ملاحظة على الطلب ${o.number}`);
    },
    ticketStatus(db, id, status) {
      const t = db.ticketBy[id];
      const ch = (db.ov.tickets[id] = db.ov.tickets[id] || { notes: [] });
      t.status = ch.status = status;
      save(db, `غيّرت حالة التذكرة ${t.number} إلى «${XD.L.ticketStatus[status].ar}»`);
    },
    ticketReply(db, id, text) {
      const t = db.ticketBy[id];
      const ch = (db.ov.tickets[id] = db.ov.tickets[id] || { notes: [] });
      const n = { by: 'panel', at: nowWall(), text };
      t.notes.push(n); ch.notes.push(n);
      if (t.status === 'new') t.status = ch.status = 'open';
      save(db, `رددت على التذكرة ${t.number}`);
    },
    hideReview(db, orderId, hidden) {
      const o = db.orderBy[orderId];
      o.review.hidden = hidden;
      db.ov.reviews[orderId] = { hidden };
      save(db, `${hidden ? 'أخفيت' : 'أظهرت'} تقييم الطلب ${o.number}`);
    },
    duty(db, id, on) {
      const w = db.workerBy[id];
      w.onDuty = on;
      db.ov.workers[id] = { onDuty: on };
      save(db, `${on ? 'أعدت' : 'أوقفت'} الإسناد الآلي لـ ${w.name}`);
    },
    offering(db, id, change) {
      const o = db.off[id];
      Object.assign(o, change);
      db.ov.offerings[id] = Object.assign(db.ov.offerings[id] || {}, change);
      const what = 'available' in change ? (change.available ? 'أتحت' : 'أوقفت') : (change.featured ? 'ميّزت' : 'ألغيت تمييز');
      save(db, `${what} «${db.svc[o.service].ar}» عند ${db.prov[o.provider].ar}`);
    },
    newCode(db, c) {
      const code = { ...c, expired: false, stacks: false, createdAt: nowWall() };
      db.ov.newCodes.push(code);
      db.codes.push({ ...code, source: 'panel' });
      save(db, `أنشأت الكود ${c.code}`);
    },
    expireCode(db, code, expired) {
      const c = db.codes.find(x => x.code === code);
      c.expired = expired;
      db.ov.codes[code] = { expired };
      save(db, `${expired ? 'أوقفت' : 'أعدت'} الكود ${code}`);
    },
    withdrawalSent(db, id) {
      const w = db.withdrawals.find(x => x.id === id);
      w.state = 'sent'; w.sentAt = nowWall();
      db.ov.withdrawals[id] = { state: 'sent', sentAt: w.sentAt };
      save(db, `اعتمدت تحويل ${XD.f.money(w.amount).replace(/[⁦-⁩]/g, '')} (${w.id})`);
    },
    storeAdvance(db, id) {
      const s = db.storeOrders.find(x => x.id === id);
      const next = { placed: 'shipped', shipped: 'delivered', returnRequested: 'returned' }[s.status];
      if (!next) return;
      const at = nowWall();
      const ch = { status: next };
      if (next === 'shipped') ch.shippedAt = at;
      if (next === 'delivered') ch.deliveredAt = at;
      Object.assign(s, ch);
      db.ov.storeOrders[id] = Object.assign(db.ov.storeOrders[id] || {}, ch);
      save(db, `حدّثت طلب المتجر ${s.number} إلى «${XD.L.storeStatus[next].ar}»`);
    },
    push(db, msg) {
      const p = { id: 'PUSH-P' + (db.ov.push.length + 1), at: nowWall(), ...msg, demo: false, panel: true };
      db.ov.push.push(p);
      db.pushLog.unshift(p);
      save(db, `سجّلت إشعاراً «${msg.title}» إلى ${msg.audienceLabel}`);
    },
  };
})();
