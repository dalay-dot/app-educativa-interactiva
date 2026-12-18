import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';
import '../../core/api.dart';
import '../../core/local.dart';
import '../../core/providers.dart';
import '../../core/session.dart';

class SubmitResult {
  SubmitResult({required this.stars, required this.xpGained, required this.newBadges, required this.streak, required this.savedOffline});
  final int stars;
  final int xpGained;
  final List<String> newBadges;
  final int? streak;
  final bool savedOffline;
}

int starsFor(int correct, int total) {
  if (total <= 0) return 1;
  final r = correct / total;
  return r >= .9 ? 3 : r >= .65 ? 2 : 1;
}

class StudentRepo {
  StudentRepo(this.api, this.local, this.userId);
  final ApiClient api;
  final LocalStore local;
  final String userId;
  static const _uuid = Uuid();

  Future<T> _cached<T>(String key, Future<dynamic> Function() fetch) async {
    try {
      final data = await fetch();
      await local.writeJson(key, data as Object);
      return data as T;
    } on ApiException catch (e) {
      final c = local.readJson(key);
      if (e.offline && c != null) return c as T;
      rethrow;
    }
  }

  Future<Map<String, dynamic>> map() => _cached('map:$userId', () => api.get('/curriculum/map'));
  Future<Map<String, dynamic>> lesson(String id) => _cached('lesson:$id', () => api.get('/curriculum/lessons/$id'));
  Future<Map<String, dynamic>> me() => _cached('me:$userId', () => api.get('/progress/me'));

  Future<SubmitResult> submit({required String lessonId, required int correct, required int total, required int durationSec}) async {
    await flush();
    final payload = {'lessonId': lessonId, 'correct': correct, 'total': total, 'durationSec': durationSec, 'clientId': _uuid.v4()};
    try {
      final r = await api.post('/progress/attempts', data: payload) as Map<String, dynamic>;
      return SubmitResult(
        stars: r['stars'] as int,
        xpGained: r['xpGained'] as int,
        newBadges: (r['newBadges'] as List).cast<String>(),
        streak: r['streak'] as int?,
        savedOffline: false,
      );
    } on ApiException catch (e) {
      if (!e.offline) rethrow;
      await local.setPending(userId, [...local.pending(userId), payload]);
      final stars = starsFor(correct, total);
      await _markCompletedLocally(lessonId, stars);
      return SubmitResult(stars: stars, xpGained: 0, newBadges: const [], streak: null, savedOffline: true);
    }
  }

  /// Reenvía los intentos guardados sin conexión. Es seguro repetirlo: el servidor ignora duplicados por clientId.
  Future<void> flush() async {
    var queue = local.pending(userId);
    while (queue.isNotEmpty) {
      try {
        await api.post('/progress/attempts', data: queue.first);
      } on ApiException catch (e) {
        if (e.offline) return;
        // Rechazado de forma definitiva (p. ej. lección ya no existe): se descarta para no bloquear la cola.
      }
      queue = queue.sublist(1);
      await local.setPending(userId, queue);
    }
  }

  Future<void> _markCompletedLocally(String lessonId, int stars) async {
    final m = local.readJson('map:$userId');
    if (m is! Map<String, dynamic>) return;
    for (final area in (m['areas'] as List)) {
      var unlockNext = false;
      for (final unit in (area['units'] as List)) {
        for (final l in (unit['lessons'] as List)) {
          if (unlockNext && l['state'] == 'locked') {
            l['state'] = 'available';
            unlockNext = false;
          }
          if (l['id'] == lessonId) {
            l['state'] = 'completed';
            if ((l['stars'] as int? ?? 0) < stars) l['stars'] = stars;
            unlockNext = true;
          }
        }
      }
    }
    await local.writeJson('map:$userId', m);
  }
}

final studentRepoProvider = Provider<StudentRepo>((ref) {
  final s = ref.watch(sessionProvider);
  if (s is! SessionActive) throw StateError('Sin sesión');
  return StudentRepo(ref.read(apiProvider), ref.read(localStoreProvider), s.user.id);
});

final mapProvider = FutureProvider.autoDispose<Map<String, dynamic>>((ref) => ref.watch(studentRepoProvider).map());
final meProvider = FutureProvider.autoDispose<Map<String, dynamic>>((ref) => ref.watch(studentRepoProvider).me());
