import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/charts.dart';
import '../../widgets/chunky.dart';
import '../../widgets/states.dart';

/// Informe de un estudiante: lo ven su representante, su docente y la administración.
class ReportPage extends ConsumerWidget {
  const ReportPage({super.key, required this.studentId, required this.name, this.canSetLimit = false});
  final String studentId;
  final String name;
  final bool canSetLimit;

  Future<void> _setLimit(BuildContext context, WidgetRef ref) async {
    const options = <int?>[null, 15, 30, 45, 60, 90];
    final picked = await showDialog<int?>(
      context: context,
      builder: (c) => SimpleDialog(
        title: const Text('Límite diario de uso'),
        children: [for (final o in options) SimpleDialogOption(onPressed: () => Navigator.pop(c, o ?? -1), child: Text(o == null ? 'Sin límite' : '$o minutos', style: const TextStyle(fontSize: 18)))],
      ),
    );
    if (picked == null) return;
    try {
      await ref.read(apiProvider).put('/progress/students/$studentId/daily-limit', data: {'minutes': picked == -1 ? null : picked});
      if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Límite guardado')));
    } on ApiException catch (e) {
      if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rep = ref.watch(reportProvider(studentId));
    return Scaffold(
      appBar: AppBar(title: Text(name, style: const TextStyle(fontWeight: FontWeight.w900))),
      body: rep.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(reportProvider(studentId))),
        data: (r) {
          final st = r['student'] as Map<String, dynamic>;
          final areas = (r['areas'] as List).cast<Map<String, dynamic>>();
          final minutes = (r['minutesLast14Days'] as List).cast<Map<String, dynamic>>();
          final reinforce = (r['reinforce'] as List).cast<String>();
          final lp = r['levelProgress'] as Map<String, dynamic>;
          final history = (r['history'] as List).cast<Map<String, dynamic>>();
          final recent = (r['recentLessons'] as List).cast<Map<String, dynamic>>();
          return ListView(padding: const EdgeInsets.all(20), children: [
            Text('${levelLabel(st['level'] as String?)} “${st['parallel'] ?? ''}” · ${st['schoolYear'] ?? 'sin aula'}', style: const TextStyle(fontSize: 16, color: Palette.mute, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            MetricGrid(children: [
              MetricTile(emoji: '📈', value: '${lp['percent'] ?? 0}%', label: 'Avance del nivel (${lp['completed']}/${lp['total']})', accent: Palette.blue),
              MetricTile(emoji: '🔥', value: '${r['streak']} ${r['streak'] == 1 ? 'día' : 'días'}', label: 'Racha (mejor ${r['bestStreak']})'),
              MetricTile(emoji: '⭐', value: '${r['xp']}', label: 'Puntos de experiencia'),
              MetricTile(emoji: '🏅', value: '${(r['badges'] as List).length}', label: 'Insignias'),
            ]),
            const SizedBox(height: 24),
            Section('Tiempo de uso (últimos 14 días, minutos)', child: DailyBars(data: minutes, valueKey: 'minutes')),
            Section(
              'Progreso y precisión por área',
              child: Column(children: [
                for (final a in areas)
                  HBar(
                    label: a['name'] as String,
                    value: (a['total'] as int) == 0 ? 0 : ((a['completed'] as int) * 100 / (a['total'] as int)).round(),
                    color: Palette.fromHex(a['color'] as String),
                    trailing: '${a['completed']}/${a['total']} · ${a['accuracy'] == null ? 'sin intentos' : '${a['accuracy']}% aciertos'}',
                  ),
              ]),
            ),
            Section(
              'Para reforzar',
              child: reinforce.isEmpty
                  ? const Text('Todo va muy bien por ahora 🎉', style: TextStyle(fontSize: 17))
                  : Wrap(spacing: 8, children: [for (final a in areas.where((a) => reinforce.contains(a['code']))) Chip(label: Text('${a['name']} · ${a['accuracy']}% de aciertos'), backgroundColor: const Color(0xFFFFE9C7))]),
            ),
            if (recent.isNotEmpty)
              Section(
                'Últimas lecciones',
                child: Column(children: [
                  for (final l in recent)
                    ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text('${l['title']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                      subtitle: Text('${areaNames[l['area']] ?? l['area']} · ${l['correct']}/${l['total']} aciertos · ${(l['at'] as String).substring(0, 10)}'),
                      trailing: StarRow(count: l['stars'] as int, size: 18),
                    ),
                ]),
              ),
            Section(
              'Histórico escolar',
              child: history.isEmpty
                  ? const Text('Sin matrículas registradas.', style: TextStyle(color: Palette.mute))
                  : Column(children: [
                      for (final h in history)
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: Palette.line, width: 2)),
                          child: Row(children: [
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text('${h['schoolYear']} · ${levelLabel(h['level'] as String)} “${h['parallel']}”', style: const TextStyle(fontWeight: FontWeight.w900)),
                                Text(h['lessonsCompleted'] == null ? 'En curso' : '${h['lessonsCompleted']} lecciones · ${h['accuracy'] ?? '–'}% aciertos · ${h['avgStars'] ?? '–'} ⭐ · ${h['minutes']} min', style: const TextStyle(color: Palette.mute, fontSize: 13)),
                                if (h['note'] != null) Text('${h['note']}', style: const TextStyle(fontSize: 12, color: Palette.mute)),
                              ]),
                            ),
                            Text(statusLabels[h['status']] ?? '${h['status']}', style: TextStyle(fontWeight: FontWeight.w900, color: h['status'] == 'ACTIVE' ? Palette.blue : h['status'] == 'REPEATED' ? Palette.coralDark : Palette.greenDark)),
                          ]),
                        ),
                    ]),
            ),
            if (canSetLimit) Section('Control parental', child: ChunkyButton(label: 'Límite diario de uso', color: Palette.blue, icon: Icons.timer_rounded, onPressed: () => _setLimit(context, ref))),
          ]);
        },
      ),
    );
  }
}
