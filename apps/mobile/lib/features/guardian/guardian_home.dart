import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import '../../widgets/states.dart';

class GuardianHome extends ConsumerWidget {
  const GuardianHome({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final kids = ref.watch(childrenProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Mi familia', style: TextStyle(fontWeight: FontWeight.w900)),
        actions: [IconButton(tooltip: 'Cerrar sesión', icon: const Icon(Icons.logout_rounded), onPressed: () => ref.read(sessionProvider.notifier).logout())],
      ),
      body: kids.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(childrenProvider)),
        data: (list) => list.isEmpty
            ? const Center(child: Padding(padding: EdgeInsets.all(28), child: Text('Aún no hay estudiantes vinculados a tu cuenta. Pide a la institución que los vincule.', textAlign: TextAlign.center, style: TextStyle(fontSize: 20))))
            : ListView(padding: const EdgeInsets.all(20), children: [
                for (final k in list)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: ListTile(
                      tileColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20), side: const BorderSide(color: Palette.line, width: 2)),
                      contentPadding: const EdgeInsets.all(14),
                      leading: Text(avatarEmoji[k['avatar']] ?? '🙂', style: const TextStyle(fontSize: 40)),
                      title: Text(k['displayName'] as String, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
                      subtitle: Text('${levelLabel((k['classroom'] as Map?)?['level'] as String?)} ${(k['classroom'] as Map?)?['parallel'] ?? ''}'),
                      trailing: const Icon(Icons.chevron_right_rounded, size: 32),
                      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportPage(studentId: k['id'] as String, name: k['displayName'] as String))),
                    ),
                  ),
              ]),
      ),
    );
  }
}

class ReportPage extends ConsumerWidget {
  const ReportPage({super.key, required this.studentId, required this.name});
  final String studentId;
  final String name;

  Future<void> _setLimit(BuildContext context, WidgetRef ref) async {
    const options = <int?>[null, 15, 30, 45, 60, 90];
    final picked = await showDialog<int?>(
      context: context,
      builder: (c) => SimpleDialog(
        title: const Text('Tiempo máximo por día'),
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
          final areas = (r['areas'] as List).cast<Map<String, dynamic>>();
          final minutes = (r['minutesLast7Days'] as List).cast<Map<String, dynamic>>();
          final maxMin = minutes.fold<int>(1, (m, e) => (e['minutes'] as int) > m ? e['minutes'] as int : m);
          final reinforce = (r['reinforce'] as List).cast<String>();
          return ListView(padding: const EdgeInsets.all(20), children: [
            Wrap(spacing: 12, runSpacing: 10, children: [
              StatPill(emoji: '🔥', value: '${r['streak']} días', label: 'Racha'),
              StatPill(emoji: '⭐', value: '${r['xp']}', label: 'Puntos'),
              StatPill(emoji: '🏅', value: '${(r['badges'] as List).length}', label: 'Insignias'),
            ]),
            const SizedBox(height: 24),
            Section(
              'Tiempo de uso (últimos 7 días, en minutos)',
              child: SizedBox(
                height: 130,
                child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  for (final m in minutes)
                    Expanded(
                      child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                        Text('${m['minutes']}', style: const TextStyle(fontSize: 12, color: Palette.mute)),
                        const SizedBox(height: 4),
                        Container(height: 6 + 70 * ((m['minutes'] as int) / maxMin), margin: const EdgeInsets.symmetric(horizontal: 6), decoration: BoxDecoration(color: Palette.blue, borderRadius: BorderRadius.circular(8))),
                        const SizedBox(height: 4),
                        Text((m['day'] as String).substring(8), style: const TextStyle(fontSize: 12)),
                      ]),
                    ),
                ]),
              ),
            ),
            Section(
              'Progreso por área',
              child: Column(children: [
                for (final a in areas)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Expanded(child: Text(a['name'] as String, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
                        Text('${a['completed']}/${a['total']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                      ]),
                      const SizedBox(height: 6),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: LinearProgressIndicator(value: (a['total'] as int) == 0 ? 0 : (a['completed'] as int) / (a['total'] as int), minHeight: 12, backgroundColor: Palette.line, color: Palette.fromHex(a['color'] as String)),
                      ),
                    ]),
                  ),
              ]),
            ),
            Section(
              'Para reforzar',
              child: reinforce.isEmpty
                  ? const Text('Todo va muy bien por ahora 🎉', style: TextStyle(fontSize: 17))
                  : Wrap(spacing: 8, children: [for (final a in areas.where((a) => reinforce.contains(a['code']))) Chip(label: Text('${a['name']} · ${a['accuracy']}% de aciertos'), backgroundColor: const Color(0xFFFFE9C7))]),
            ),
            Section('Control parental', child: ChunkyButton(label: 'Límite diario de uso', color: Palette.blue, icon: Icons.timer_rounded, onPressed: () => _setLimit(context, ref))),
          ]);
        },
      ),
    );
  }
}
