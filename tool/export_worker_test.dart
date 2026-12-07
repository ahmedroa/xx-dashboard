// Dumps the worker app's workers, their sample week and its rules to JSON (tool/refresh.sh).
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:xx_worker/app/config.dart';
import 'package:xx_worker/data/demo_seed.dart';
import 'package:xx_worker/data/geo.dart';

void main() {
  test('export', () {
    final now = DateTime(2026, 12, 7, 10, 0);
    final out = <String, Object?>{
      'now': now.toIso8601String(),
      'provider': DemoDirectory.provider,
      'workers': [
        for (final w in DemoDirectory.workers)
          {
            'phone': w.phone,
            'name': w.name,
            'provider': w.provider,
            'manager': w.manager,
            'skills': [for (final s in w.skills) s.name],
            'areas': w.areas,
            'shiftStart': w.shiftStart,
            'shiftEnd': w.shiftEnd,
            'offDays': w.offDays,
            'transport': w.transport.name,
            'since': w.since.toIso8601String(),
            'rating': w.rating == null ? null : [w.rating!.value, w.rating!.count],
            'jobs': [for (final j in seedJobs(w, now)) j.toJson()],
          },
      ],
      'districts': DemoArea.districts,
      'rules': {
        'setOffBeforeMin': WorkRules.setOffBefore.inMinutes,
        'arriveBeforeMin': WorkRules.arriveBefore.inMinutes,
        'photosBefore': WorkRules.photosBefore,
        'photosAfter': WorkRules.photosAfter,
        'maxPhotos': WorkRules.maxPhotos,
        'noShowWaitMin': WorkRules.noShowWait.inMinutes,
        'noShowCalls': WorkRules.noShowCalls,
        'lateSteps': WorkRules.lateSteps,
        'extraMax': WorkRules.extraMax,
        'extraMinutes': WorkRules.extraMinutes,
        'chatAfterH': WorkRules.chatAfter.inHours,
        'complaintWindowH': WorkRules.complaintWindow.inHours,
      },
    };
    File(Platform.environment['OUT']!).writeAsStringSync(const JsonEncoder.withIndent(' ').convert(out));
  });
}
