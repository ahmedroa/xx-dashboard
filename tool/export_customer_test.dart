// Dumps the customer app's catalogue and money terms to JSON for the dashboard (tool/refresh.sh).
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:xx/app/config.dart';
import 'package:xx/data/catalog_en.dart';
import 'package:xx/data/geo.dart';
import 'package:xx/data/packages.dart';
import 'package:xx/data/sample_catalog.dart';
import 'package:xx/data/store.dart';

String? en(String ar) => catalogEnglish[ar];

void main() {
  test('export', () {
    final c = SampleCatalog();
    final out = <String, Object?>{
      'categories': [
        for (final x in c.categories)
          {'id': x.id, 'ar': x.nameAr, 'en': en(x.nameAr), 'subs': x.subcategoryIds, 'photo': x.photo},
      ],
      'subcategories': [
        for (final x in c.subcategories) {'id': x.id, 'cat': x.categoryId, 'ar': x.nameAr, 'en': en(x.nameAr)},
      ],
      'services': [
        for (final s in c.services)
          {
            'id': s.id,
            'cat': s.categoryId,
            'sub': s.subcategoryId,
            'ar': s.nameAr,
            'en': en(s.nameAr),
            'desc': s.descriptionAr,
            'inc': s.includesAr,
            'exc': s.excludesAr,
            'dur': s.durationMinutes,
            'rating': s.rating == null ? null : [s.rating!.value, s.rating!.count],
            'kw': s.keywords.length,
            'qty': s.quantityNounAr,
            'photo': c.photoOf(s),
            'ownPhoto': s.photo != null,
          },
      ],
      'providers': [
        for (final p in c.providers)
          {
            'id': p.id,
            'ar': p.nameAr,
            'en': en(p.nameAr),
            'rating': p.rating == null ? null : [p.rating!.value, p.rating!.count],
            'minOrder': p.minOrder,
            'travelFee': p.travelFee,
            'rescheduleHours': p.rescheduleHours,
            'fridayFromHour': p.fridayFromHour,
            'lateCancelFee': p.lateCancelFee,
            'cities': p.cities,
            'logo': p.logo,
          },
      ],
      'offerings': [
        for (final o in c.offerings)
          {
            'id': o.id,
            'service': o.serviceId,
            'provider': o.providerId,
            'discount': o.discountPercent,
            'available': o.available,
            'featured': o.featured,
            'maxQty': o.maxQuantity,
            'startPrice': o.startPrice,
            'groups': [
              for (final g in o.groups)
                {
                  'id': g.id,
                  'ar': g.nameAr,
                  'required': g.required,
                  'multiple': g.multiple,
                  'choices': [
                    for (final ch in g.choices) {'id': ch.id, 'ar': ch.nameAr, 'price': ch.price, 'available': ch.available},
                  ],
                },
            ],
            'questions': [
              for (final q in o.questions) {'id': q.id, 'ar': q.labelAr, 'kind': q.kind.name, 'required': q.required},
            ],
          },
      ],
      'codes': [
        for (final d in c.codes)
          {'code': d.code, 'percent': d.percent, 'maxOff': d.maxOff, 'cat': d.categoryId, 'expired': d.expired, 'stacks': d.stacksWithOffers},
      ],
      'packages': [
        for (final p in samplePackages)
          {
            'id': p.id,
            'offering': p.offeringId,
            'ar': p.name,
            'visits': p.visits,
            'validDays': p.validDays,
            'every': p.every,
            'single': p.single(c),
            'price': p.price(c),
            'perVisit': p.perVisit(c),
            'saving': p.saving(c),
          },
      ],
      'productCategories': [
        for (final x in productCategories) {'id': x.id, 'ar': x.nameAr},
      ],
      'products': [
        for (final p in sampleProducts)
          {
            'id': p.id,
            'cat': p.categoryId,
            'ar': p.nameAr,
            'brand': p.brand,
            'unit': p.unitAr,
            'price': p.price,
            'original': p.original,
            'stock': p.stock,
            'returnDays': p.returnDays,
          },
      ],
      'districts': DemoArea.districts,
      'city': DemoArea.city,
      'pay': {
        'tabbyParts': PayConfig.tabbyParts,
        'tamaraParts': PayConfig.tamaraParts,
        'instalmentMin': PayConfig.instalmentMin,
        'instalmentMax': PayConfig.instalmentMax,
        'topUpAmounts': PayConfig.topUpAmounts,
        'topUpMin': PayConfig.topUpMin,
        'topUpMax': PayConfig.topUpMax,
        'withdrawals': PayConfig.withdrawals,
        'withdrawMin': PayConfig.withdrawMin,
        'giftAmounts': PayConfig.giftAmounts,
        'giftMin': PayConfig.giftMin,
        'giftMax': PayConfig.giftMax,
        'giftValidMonths': PayConfig.giftValidMonths,
        'referralFriend': PayConfig.referralFriend,
        'referralInviter': PayConfig.referralInviter,
        'stampsPerReward': PayConfig.stampsPerReward,
        'stampReward': PayConfig.stampReward,
        'packageSaving': PayConfig.packageSaving,
      },
      'store': {
        'deliveryFee': StoreConfig.deliveryFee,
        'freeFrom': StoreConfig.freeFrom,
        'deliveryDays': {for (final e in StoreConfig.deliveryDays.entries) e.key: [e.value.$1, e.value.$2]},
        'maxEach': StoreConfig.maxEach,
      },
      'app': {
        'name': AppConfig.appName,
        'version': AppConfig.version,
        'companyName': AppConfig.companyName,
        'cr': AppConfig.commercialRegistration,
        'vat': AppConfig.vatNumber,
        'supportEmail': AppConfig.supportEmail,
        'supportPhone': AppConfig.supportPhone,
      },
    };
    File(Platform.environment['OUT']!).writeAsStringSync(const JsonEncoder.withIndent(' ').convert(out));
  });
}
