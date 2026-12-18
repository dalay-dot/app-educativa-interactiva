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


final usersProvider = FutureProvider.autoDispose.family<List<Map<String, dynamic>>, String?>((ref, role) async {
  final r = await ref.read(apiProvider).get('/users', query: {'pageSize': 100, 'role': ?role}) as Map<String, dynamic>;
  return (r['items'] as List).cast<Map<String, dynamic>>();
});

final yearsProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  return ((await ref.read(apiProvider).get('/school-years')) as List).cast<Map<String, dynamic>>();
});

final classroomsProvider = FutureProvider.autoDispose.family<List<Map<String, dynamic>>, String?>((ref, yearId) async {
  return ((await ref.read(apiProvider).get('/classrooms', query: {'schoolYearId': ?yearId})) as List).cast<Map<String, dynamic>>();
});

final classroomReportProvider = FutureProvider.autoDispose.family<Map<String, dynamic>, String>((ref, id) async {
  return (await ref.read(apiProvider).get('/reports/classrooms/$id')) as Map<String, dynamic>;
});

final rosterProvider = FutureProvider.autoDispose.family<Map<String, dynamic>, String>((ref, id) async {
  return (await ref.read(apiProvider).get('/classrooms/$id/roster')) as Map<String, dynamic>;
});

final teacherOverviewProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  return ((await ref.read(apiProvider).get('/reports/teacher/me')) as List).cast<Map<String, dynamic>>();
});

final settingsProvider = FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  return (await ref.read(apiProvider).get('/settings')) as Map<String, dynamic>;
});

/// Usuarios con búsqueda y filtro por rol (el servidor pagina; aquí se pide hasta 100).
final userSearchProvider = FutureProvider.autoDispose.family<List<Map<String, dynamic>>, ({String? role, String q})>((ref, f) async {
  final r = await ref.read(apiProvider).get('/users', query: {'pageSize': 100, 'role': ?f.role, if (f.q.isNotEmpty) 'q': f.q}) as Map<String, dynamic>;
  return (r['items'] as List).cast<Map<String, dynamic>>();
});
