import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';
import '../shared/classroom_page.dart';

class TeacherHome extends ConsumerWidget {
  const TeacherHome({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mine = ref.watch(teacherOverviewProvider);
    final name = (ref.watch(sessionProvider) as SessionActive).user.displayName;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Mis cursos', style: TextStyle(fontWeight: FontWeight.w900)),
        actions: [IconButton(tooltip: 'Cerrar sesión', icon: const Icon(Icons.logout_rounded), onPressed: () => ref.read(sessionProvider.notifier).logout())],
      ),
      body: mine.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(teacherOverviewProvider)),
        data: (list) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(teacherOverviewProvider),
          child: ListView(padding: const EdgeInsets.all(20), children: [
            Text('Hola, $name 👋', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
            const SizedBox(height: 4),
            const Text('Estos son los cursos que tienes asignados este año lectivo.', style: TextStyle(color: Palette.mute)),
            const SizedBox(height: 16),
            if (list.isEmpty) const Padding(padding: EdgeInsets.all(24), child: Text('Aún no tienes cursos asignados. Pide a la administración que te asigne.', textAlign: TextAlign.center)),
            for (final c in list)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Material(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(20),
                    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ClassroomPage(classroomId: c['id'] as String, title: '${levelLabel(c['level'] as String)} “${c['parallel']}”'))),
                    child: Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(20), border: Border.all(color: Palette.line, width: 2)),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: Text('${levelLabel(c['level'] as String)} “${c['parallel']}”', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900))),
                          if (c['tutor'] == true) const Chip(label: Text('Tutor/a'), visualDensity: VisualDensity.compact, backgroundColor: Color(0xFFDDEBFF)),
                        ]),
                        Text((c['areas'] as List).map((a) => areaNames[a] ?? a).join(' · '), style: const TextStyle(color: Palette.mute)),
                        const SizedBox(height: 10),
                        Wrap(spacing: 14, runSpacing: 6, children: [
                          Text('🧒 ${(c['summary'] as Map)['students']} estudiantes'),
                          Text('📈 ${(c['summary'] as Map)['avgPercent'] ?? '–'}% avance'),
                          Text('🎯 ${(c['summary'] as Map)['avgAccuracy'] ?? '–'}% aciertos'),
                          Text('⚠️ ${(c['summary'] as Map)['atRisk']} en alerta'),
                        ]),
                      ]),
                    ),
                  ),
                ),
              ),
          ]),
        ),
      ),
    );
  }
}
