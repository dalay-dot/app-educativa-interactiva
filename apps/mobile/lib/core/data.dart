import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'providers.dart';

/// Lecturas simples para los paneles de adultos (representante y administración).
final childrenProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final r = await ref.read(apiProvider).get('/guardians/me/students') as List;
  return r.cast<Map<String, dynamic>>();
});

final reportProvider = FutureProvider.autoDispose.family<Map<String, dynamic>, String>((ref, id) async {
  return (await ref.read(apiProvider).get('/reports/students/$id')) as Map<String, dynamic>;
});

final overviewProvider = FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  return (await ref.read(apiProvider).get('/reports/overview')) as Map<String, dynamic>;
});

final classroomsProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  return ((await ref.read(apiProvider).get('/classrooms')) as List).cast<Map<String, dynamic>>();
});

final usersProvider = FutureProvider.autoDispose.family<List<Map<String, dynamic>>, String?>((ref, role) async {
  final r = await ref.read(apiProvider).get('/users', query: {'pageSize': 100, 'role': ?role}) as Map<String, dynamic>;
  return (r['items'] as List).cast<Map<String, dynamic>>();
});
