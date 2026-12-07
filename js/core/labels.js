// The words the two apps use for every state, copied from their code so the dashboard and
// the phones say the same thing. Each entry names the file it comes from.
// `tone` is the state's colour family (never colour alone: the word always shows).
(function () {
  const XD = window.XD;

  XD.L = {
    // xx: lib/data/account.dart, OrderStatus (BR-C09)
    orderStatus: {
      pending: { ar: 'بانتظار تأكيد المزود', tone: 'warn', icon: 'hourglass' },
      confirmed: { ar: 'مؤكد', tone: 'info', icon: 'ok' },
      onTheWay: { ar: 'الفني في الطريق', tone: 'info', icon: 'nav' },
      inProgress: { ar: 'بدأ العمل', tone: 'brand', icon: 'field' },
      completed: { ar: 'مكتمل', tone: 'good', icon: 'check' },
      cancelled: { ar: 'ملغي', tone: 'neutral', icon: 'circleX' },
      needsAction: { ar: 'يحتاج إجراء من العميل', tone: 'bad', icon: 'resched' },
    },
    // xx Worker: lib/data/models.dart, JobStatus
    jobStatus: {
      assigned: { ar: 'مسندة', tone: 'info', icon: 'assign' },
      onTheWay: { ar: 'في الطريق', tone: 'info', icon: 'nav' },
      arrived: { ar: 'وصل', tone: 'brand', icon: 'pin' },
      working: { ar: 'جارٍ العمل', tone: 'brand', icon: 'field' },
      completed: { ar: 'مكتملة', tone: 'good', icon: 'check' },
      cancelled: { ar: 'ملغاة', tone: 'neutral', icon: 'circleX' },
      failed: { ar: 'متعذّرة', tone: 'bad', icon: 'ban' },
    },
    // xx: OrderEvent.kind + Actor
    orderEvent: {
      placed: 'أنشأ الطلب', paid: 'دُفع', status: 'تغيّرت الحالة', rescheduled: 'تغيّر الموعد', cancelled: 'أُلغي',
      refunded: 'استُرد المبلغ', rated: 'قيّم الخدمة', assigned: 'أُسند الفني', arrived: 'وصل الفني', extraAsked: 'طلب عملاً إضافياً',
      extraApproved: 'وافق على العمل الإضافي ودفع', extraDeclined: 'رفض العمل الإضافي', photos: 'أضاف صوراً', note: 'ملاحظة داخلية',
    },
    actor: { customer: 'العميل', provider: 'المزود', system: 'النظام', worker: 'العامل', manager: 'المدير', panel: 'اللوحة' },
    // xx Worker: EventKind
    jobEvent: {
      assigned: 'أُسندت', rescheduled: 'تغيّر الموعد', setOff: 'انطلق', late: 'أبلغ أنه سيتأخر', arrived: 'وصل', photos: 'صوّر',
      started: 'بدأ العمل', extraAsked: 'طلب عملاً إضافياً', extraApproved: 'وافق العميل على الإضافي', extraDeclined: 'رفض العميل الإضافي',
      finished: 'أنهى المهمة', cancelled: 'أُلغيت', issue: 'أبلغ عن مشكلة', called: 'اتصل بالعميل', reviewed: 'قيّم العميل',
    },
    // xx: PaymentMethod (BR-C08)
    method: {
      applePay: { ar: 'Apple Pay', icon: 'nfc' }, googlePay: { ar: 'Google Pay', icon: 'nfc' }, mada: { ar: 'بطاقة مدى', icon: 'card' },
      card: { ar: 'بطاقة ائتمانية', icon: 'card' }, stcPay: { ar: 'STC Pay', icon: 'phoneApp' }, tabby: { ar: 'تابي', icon: 'resched' },
      tamara: { ar: 'تمارا', icon: 'resched' }, wallet: { ar: 'رصيد المحفظة', icon: 'wallet' }, package: { ar: 'من الباقة', icon: 'package' },
      none: { ar: 'بلا دفع', icon: 'ok' },
    },
    // xx: PaymentState
    payment: {
      paid: { ar: 'مدفوع', tone: 'good' }, refundPending: { ar: 'الاسترداد لم يُرسل', tone: 'bad' },
      refunded: { ar: 'مسترد بالكامل', tone: 'neutral' }, partlyRefunded: { ar: 'مسترد جزئياً', tone: 'warn' },
    },
    // xx: CancelReason, plus the two the provider side closes with (dashboard words)
    cancelReason: {
      changedMind: 'لم يعد بحاجة إلى الخدمة', wrongTime: 'الموعد لم يعد يناسبه', wrongAddress: 'اختار عنواناً خاطئاً',
      foundAnother: 'وجد مزوداً آخر', price: 'السعر أعلى مما توقع', providerAsked: 'طلب المزود الإلغاء', other: 'سبب آخر',
      providerCancelled: 'اعتذر المزود عن الموعد', noShow: 'تعذّر: العميل غير موجود', providerNoShow: 'لم يحضر المزود',
      panel: 'ألغته اللوحة',
    },
    // xx: ReviewTag
    reviewTag: {
      onTime: { ar: 'وصل في الموعد', good: true }, quality: { ar: 'جودة العمل', good: true }, polite: { ar: 'تعامل لطيف', good: true },
      clean: { ar: 'ترك المكان نظيفاً', good: true }, value: { ar: 'سعر مناسب', good: true }, late: { ar: 'تأخر عن الموعد', good: false },
      incomplete: { ar: 'لم يكمل العمل', good: false },
    },
    // xx: TicketTopic, CallWindow. The ticket's status is the dashboard's own column.
    ticketTopic: {
      order: 'مشكلة في طلب', payment: 'الدفع والاسترداد', provider: 'سلوك المزود أو جودة العمل', app: 'مشكلة في التطبيق',
      account: 'حسابي', warranty: 'زيارة ضمان', other: 'موضوع آخر',
    },
    callWindow: { soon: 'في أقرب وقت خلال ساعات العمل', evening: 'اليوم مساءً، من 4 إلى 9 م', tomorrow: 'غداً صباحاً، من 9 إلى 12 ظهراً' },
    ticketStatus: {
      new: { ar: 'جديدة', tone: 'bad' }, open: { ar: 'قيد المعالجة', tone: 'warn' }, resolved: { ar: 'حُلّت', tone: 'good' },
    },
    // xx: ReportReason (a message the customer reported)
    reportReason: {
      offPlatform: 'يطلب الدفع خارج التطبيق', contact: 'يطلب رقماً أو يشارك رقمه', abuse: 'إساءة أو كلام غير لائق', other: 'سبب آخر',
    },
    // xx: WalletKind, WithdrawalState
    walletKind: {
      topUp: 'شحن الرصيد', refund: 'استرداد طلب', payment: 'دفع طلب', giftCard: 'بطاقة إهداء', giftBought: 'شراء بطاقة إهداء',
      referral: 'مكافأة دعوة', loyalty: 'مكافأة طوابع الولاء', withdrawal: 'تحويل إلى الحساب البنكي',
    },
    withdrawal: { review: { ar: 'قيد المراجعة', tone: 'warn' }, sent: { ar: 'حُوّل', tone: 'good' }, rejected: { ar: 'رُفض وأعيد للمحفظة', tone: 'neutral' } },
    // xx: gift_cards_screen.dart GiftStatus
    gift: { waiting: { ar: 'لم تُستخدم', tone: 'warn' }, added: { ar: 'أُضيفت لمحفظة', tone: 'good' }, expired: { ar: 'انتهت', tone: 'neutral' } },
    // xx: StoreStatus, ReturnReason
    storeStatus: {
      placed: { ar: 'يُجهَّز', tone: 'warn' }, shipped: { ar: 'خرج للتوصيل', tone: 'info' }, delivered: { ar: 'وصل', tone: 'good' },
      cancelled: { ar: 'ملغي', tone: 'neutral' }, returnRequested: { ar: 'طلب إرجاع', tone: 'bad' }, returned: { ar: 'أُرجع', tone: 'neutral' },
    },
    returnReason: { damaged: 'وصل تالفاً', wrong: 'وصل منتج مختلف', unwanted: 'لم يعد يحتاجه' },
    // xx: QuoteStage
    quoteStage: {
      waiting: { ar: 'بانتظار العروض', tone: 'warn' }, offers: { ar: 'وصلت عروض', tone: 'info' }, noOffers: { ar: 'لا عروض قائمة', tone: 'neutral' },
      accepted: { ar: 'قبل عرضاً', tone: 'good' }, cancelled: { ar: 'ألغاه العميل', tone: 'neutral' },
    },
    // xx Worker: IssueKind
    issue: {
      noShow: { ar: 'العميل لم يحضر', ends: true }, wrongAddress: { ar: 'العنوان غير صحيح أو لا يجده' },
      noAccess: { ar: 'لا يستطيع الدخول إلى الموقع' }, offPlatform: { ar: 'العميل يطلب دفعاً أو عملاً خارج الطلب' },
      unsafe: { ar: 'لا يشعر بالأمان', urgent: true }, other: { ar: 'مشكلة أخرى' },
    },
    extraState: { pending: { ar: 'بانتظار رد العميل', tone: 'warn' }, approved: { ar: 'وافق العميل ودفع', tone: 'good' }, declined: { ar: 'رفض العميل', tone: 'neutral' } },
    transport: { self: 'يتوجه بنفسه', company: 'يوصله سائق المنشأة' },
    source: { store: 'متجر التطبيقات', referral: 'دعوة صديق', social: 'حملة تواصل', search: 'بحث' },
    // xx: NoticeKind (customer) and xx Worker: NoticeKind (worker)
    notice: {
      placed: 'استلمنا طلبك', confirmed: 'أكد المزود', onTheWay: 'الفني في الطريق', started: 'بدأ العمل', completed: 'اكتمل الطلب',
      cancelled: 'أُلغي الطلب', needsAction: 'يحتاج إجراء منك', rescheduled: 'تغيّر الموعد', refunded: 'استُرد المبلغ',
      message: 'رسالة جديدة', arrived: 'وصل الفني', extraAsked: 'طلب عمل إضافي', quoteOffers: 'وصلت عروض لطلبك',
    },
    workerNotice: {
      assigned: 'مهمة جديدة', rescheduled: 'تغيّر موعد مهمة', cancelled: 'أُلغيت مهمة', message: 'رسالة من العميل',
      extraApproved: 'وافق العميل على الإضافي', extraDeclined: 'رفض العميل الإضافي', reviewed: 'قيّم العميل زيارتك',
    },
  };
})();
