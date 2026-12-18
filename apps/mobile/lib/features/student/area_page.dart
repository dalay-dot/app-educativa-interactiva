import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import '../../widgets/states.dart';
import 'lesson_player.dart';
import 'repo.dart';

class AreaPage extends ConsumerWidget {
  const AreaPage({super.key, required this.areaCode});
  final String areaCode;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final map = ref.watch(mapProvider);
    return map.when(
      loading: () => const Scaffold(body: Center(child: CircularProgressIndicator())),
      error: (e, _) => Scaffold(appBar: AppBar(), body: FriendlyError(error: e, onRetry: () => ref.invalidate(mapProvider))),
      data: (m) {
        final area = (m['areas'] as List).cast<Map<String, dynamic>>().firstWhere((a) => a['code'] == areaCode);
        final color = Palette.fromHex(area['color'] as String);
        return Scaffold(
          appBar: AppBar(title: Text(area['name'] as String, style: const TextStyle(fontWeight: FontWeight.w900))),
          body: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 40), children: [
            for (final u in (area['units'] as List).cast<Map<String, dynamic>>()) ...[
              Container(
                margin: const EdgeInsets.symmetric(vertical: 10),
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(18)),
                child: Text(u['title'] as String, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
              ),
              for (var i = 0; i < (u['lessons'] as List).length; i++)
                _Node(lesson: (u['lessons'] as List)[i] as Map<String, dynamic>, index: i, color: color),
            ],
          ]),
        );
      },
    );
  }
}

class _Node extends ConsumerWidget {
  const _Node({required this.lesson, required this.index, required this.color});
  final Map<String, dynamic> lesson;
  final int index;
  final Color color;

  Future<void> _open(BuildContext context, WidgetRef ref) async {
    final state = lesson['state'] as String;
    if (state == 'locked') {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Completa la lección anterior para abrir esta 🔒')));
      return;
    }
    final me = await ref.read(meProvider.future).catchError((_) => <String, dynamic>{});
    final limit = me['dailyLimitMinutes'] as int?;
    if (limit != null && ((me['todaySeconds'] as int?) ?? 0) >= limit * 60) {
      if (context.mounted) {
        showDialog<void>(
          context: context,
          builder: (c) => AlertDialog(
            title: const Text('¡Por hoy terminamos! 🌙'),
            content: const Text('Ya aprendiste mucho hoy. Descansa y mañana seguimos con nuevas aventuras.'),
            actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Entendido'))],
          ),
        );
      }
      return;
    }
    if (!context.mounted) return;
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => LessonPlayer(lessonId: lesson['id'] as String)));
    ref.invalidate(mapProvider);
    ref.invalidate(meProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = lesson['state'] as String;
    final stars = (lesson['stars'] as int?) ?? 0;
    final offset = sin(index * 1.1) * 60;
    final locked = state == 'locked';
    final completed = state == 'completed';
    final face = locked ? const Color(0xFFD5D0C4) : completed ? color : Colors.white;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Transform.translate(
        offset: Offset(offset, 0),
        child: Column(children: [
          Semantics(
            button: true,
            label: '${lesson['title']}, ${locked ? 'bloqueada' : completed ? 'completada' : 'disponible'}',
            child: GestureDetector(
              onTap: () => _open(context, ref),
              child: Container(
                width: 88,
                height: 88,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: face,
                  shape: BoxShape.circle,
                  border: Border.all(color: locked ? const Color(0xFFB9B3A3) : color, width: 6),
                  boxShadow: [BoxShadow(color: locked ? const Color(0xFFB9B3A3) : Palette.darken(color), offset: const Offset(0, 6))],
                ),
                child: Icon(locked ? Icons.lock_rounded : completed ? Icons.check_rounded : Icons.play_arrow_rounded, size: 44, color: locked ? Palette.mute : completed ? Colors.white : color),
              ),
            ),
          ),
          const SizedBox(height: 6),
          if (completed) StarRow(count: stars, size: 22) else Text(lesson['title'] as String, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: locked ? Palette.mute : Palette.ink)),
        ]),
      ),
    );
  }
}
