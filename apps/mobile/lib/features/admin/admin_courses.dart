import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';
import '../shared/classroom_page.dart';
import 'admin_utils.dart';

class AdminCourses extends ConsumerStatefulWidget {
  const AdminCourses({super.key});
  @override
  ConsumerState<AdminCourses> createState() => _AdminCoursesState();
}

class _AdminCoursesState extends ConsumerState<AdminCourses> {
  String? yearId;

  Future<void> _generate(String year) async {
    final levels = <String>{...['EGB_1', 'EGB_2', 'EGB_3', 'EGB_4', 'EGB_5', 'EGB_6', 'EGB_7']};
    final parallels = TextEditingController(text: 'A, B');
    final capacity = TextEditingController(text: '35');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: const Text('Generar cursos y paralelos'),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Se crean todas las combinaciones de curso y paralelo que no existan todavía.'),
              const SizedBox(height: 8),
              Wrap(spacing: 6, children: [
                for (final l in ['EGB_1', 'EGB_2', 'EGB_3', 'EGB_4', 'EGB_5', 'EGB_6', 'EGB_7'])
                  FilterChip(label: Text(levelShort(l)), selected: levels.contains(l), onSelected: (v) => set(() => v ? levels.add(l) : levels.remove(l))),
              ]),
              const SizedBox(height: 8),
              TextField(controller: parallels, decoration: const InputDecoration(labelText: 'Paralelos (separados por coma)', helperText: 'Ej.: A, B, C')),
              TextField(controller: capacity, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Capacidad por aula')),
            ]),
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Generar'))],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    final list = parallels.text.split(',').map((e) => e.trim().toUpperCase()).where((e) => e.isNotEmpty).toList();
    await guarded(context, () async {
      final r = await ref.read(apiProvider).post('/school-years/$year/classrooms/generate', data: {'levels': levels.toList(), 'parallels': list, if (int.tryParse(capacity.text) != null) 'capacity': int.parse(capacity.text)}) as Map<String, dynamic>;
      ref.invalidate(classroomsProvider);
      if (mounted) snack(context, '${r['created']} aulas creadas, ${r['skipped']} ya existían');
    });
  }

  @override
  Widget build(BuildContext context) {
    final years = ref.watch(yearsProvider);
    return years.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(yearsProvider)),
      data: (ys) {
        if (ys.isEmpty) return const Center(child: Padding(padding: EdgeInsets.all(28), child: Text('Primero crea un año lectivo en Ajustes.', textAlign: TextAlign.center, style: TextStyle(fontSize: 18))));
        final current = ys.firstWhere((y) => y['isCurrent'] == true, orElse: () => ys.first);
        final selected = yearId ?? current['id'] as String;
        final rooms = ref.watch(classroomsProvider(selected));
        return Scaffold(
          backgroundColor: Colors.transparent,
          floatingActionButton: FloatingActionButton.extended(onPressed: () => _generate(selected), icon: const Icon(Icons.auto_awesome_motion_rounded), label: const Text('Generar cursos')),
          body: Column(children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 4),
              child: DropdownButtonFormField<String>(
                initialValue: selected,
                decoration: const InputDecoration(labelText: 'Año lectivo'),
                items: [for (final y in ys) DropdownMenuItem(value: y['id'] as String, child: Text('${y['name']}${y['isCurrent'] == true ? '  ·  vigente' : ''}  (${y['status']})'))],
                onChanged: (v) => setState(() => yearId = v),
              ),
            ),
            Expanded(
              child: rooms.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(classroomsProvider)),
                data: (list) => list.isEmpty
                    ? const Center(child: Text('Este año aún no tiene cursos.\nUsa “Generar cursos”.', textAlign: TextAlign.center, style: TextStyle(fontSize: 17)))
                    : ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 90), children: [
                        for (final c in list)
                          Card(
                            elevation: 0,
                            margin: const EdgeInsets.only(bottom: 10),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: const BorderSide(color: Palette.line, width: 2)),
                            child: ListTile(
                              contentPadding: const EdgeInsets.fromLTRB(16, 8, 12, 8),
                              title: Text('${levelLabel(c['level'] as String)} “${c['parallel']}”', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                              subtitle: Text('${shiftLabels[c['shift']] ?? ''} · ${c['students']}${c['capacity'] == null ? '' : '/${c['capacity']}'} estudiantes\nTutor/a: ${(c['tutor'] as Map?)?['displayName'] ?? 'sin asignar'}'),
                              isThreeLine: true,
                              trailing: const Icon(Icons.chevron_right_rounded),
                              onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ClassroomPage(classroomId: c['id'] as String, title: '${levelLabel(c['level'] as String)} “${c['parallel']}”', admin: true))),
                            ),
                          ),
                      ]),
              ),
            ),
          ]),
        );
      },
    );
  }
}
