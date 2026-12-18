import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/theme.dart';
import '../../widgets/charts.dart';
import '../../widgets/states.dart';

class AdminOverview extends ConsumerWidget {
  const AdminOverview({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ov = ref.watch(overviewProvider);
    return ov.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(overviewProvider)),
      data: (o) {
        final roles = o['usersByRole'] as Map<String, dynamic>;
        final year = o['schoolYear'] as Map<String, dynamic>?;
        final daily = (o['daily'] as List).cast<Map<String, dynamic>>();
        final byLevel = (o['byLevel'] as List).cast<Map<String, dynamic>>();
        final byArea = (o['byArea'] as List).cast<Map<String, dynamic>>();
        final hardest = (o['hardestLessons'] as List).cast<Map<String, dynamic>>();
        final top = (o['topStudents'] as List).cast<Map<String, dynamic>>();
        return RefreshIndicator(
          onRefresh: () async => ref.invalidate(overviewProvider),
          child: ListView(padding: const EdgeInsets.all(20), children: [
            Text(year == null ? 'Sin año lectivo vigente' : 'Año lectivo ${year['name']}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: Palette.mute)),
            const SizedBox(height: 10),
            MetricGrid(children: [
              MetricTile(emoji: '🧒', value: '${o['enrolled']}', label: 'Estudiantes matriculados'),
              MetricTile(emoji: '👩‍🏫', value: '${roles['TEACHER'] ?? 0}', label: 'Docentes'),
              MetricTile(emoji: '👨‍👩‍👧', value: '${roles['GUARDIAN'] ?? 0}', label: 'Representantes'),
              MetricTile(emoji: '📈', value: '${o['activeStudents7d']}', label: 'Estudiantes activos (7 días)', accent: Palette.blue),
              MetricTile(emoji: '⏱️', value: '${o['minutes7d']} min', label: 'Tiempo de estudio (7 días)'),
              MetricTile(emoji: '✅', value: '${o['attempts7d']}', label: 'Lecciones realizadas (7 días)'),
              MetricTile(emoji: '🎯', value: '${o['accuracy7d'] ?? '–'}%', label: 'Aciertos (7 días)'),
              MetricTile(emoji: '⭐', value: '${o['avgStars7d'] ?? '–'}', label: 'Estrellas promedio'),
              MetricTile(emoji: '😴', value: '${o['inactiveStudents7d']}', label: 'Sin actividad en 7 días', accent: (o['inactiveStudents7d'] as int) > 0 ? Palette.coralDark : Palette.green),
            ]),
            const SizedBox(height: 24),
            Section('Estudiantes activos por día (14 días)', child: DailyBars(data: [for (final d in daily) {'day': d['day'], 'v': d['students']}], valueKey: 'v')),
            Section(
              'Avance por curso',
              child: Column(children: [for (final l in byLevel) HBar(label: '${levelLabel(l['level'] as String)} · ${l['students']} estudiantes', value: l['completion'] as num, color: Palette.blue, trailing: '${l['completion']}% completado · ${l['accuracy'] ?? '–'}% aciertos')]),
            ),
            Section(
              'Aciertos por materia (30 días)',
              child: Column(children: [for (final a in byArea) HBar(label: a['name'] as String, value: a['accuracy'] as num?, color: Palette.fromHex(a['color'] as String), trailing: '${a['accuracy'] ?? '–'}% · ${a['attempts']} intentos')]),
            ),
            if (hardest.isNotEmpty)
              Section(
                'Lecciones más difíciles',
                child: Column(children: [
                  for (final h in hardest)
                    ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: const Text('🧩', style: TextStyle(fontSize: 22)),
                      title: Text('${h['title']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                      subtitle: Text('${levelLabel(h['level'] as String)} · ${areaNames[h['area']] ?? h['area']} · ${h['attempts']} intentos'),
                      trailing: Text('${h['accuracy']}%', style: const TextStyle(fontWeight: FontWeight.w900, color: Palette.coralDark)),
                    ),
                ]),
              ),
            if (top.isNotEmpty)
              Section(
                'Mayor puntaje',
                child: Column(children: [
                  for (final (i, s) in top.indexed)
                    ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: Text(['🥇', '🥈', '🥉', '🏅', '🏅'][i], style: const TextStyle(fontSize: 24)),
                      title: Text('${s['name']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                      subtitle: Text(levelLabel(s['level'] as String?)),
                      trailing: Text('${s['xp']} XP', style: const TextStyle(fontWeight: FontWeight.w900)),
                    ),
                ]),
              ),
          ]),
        );
      },
    );
  }
}
