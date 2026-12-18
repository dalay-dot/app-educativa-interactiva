import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/charts.dart';
import '../../widgets/states.dart';
import 'student_report.dart';

/// Detalle de un aula: indicadores, desempeño por materia y estudiantes con alertas.
/// La administración además gestiona docentes y matrículas.
class ClassroomPage extends ConsumerWidget {
  const ClassroomPage({super.key, required this.classroomId, required this.title, this.admin = false});
  final String classroomId;
  final String title;
  final bool admin;

  void _snack(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

  Future<void> _enroll(BuildContext context, WidgetRef ref) async {
    final q = TextEditingController();
    final picked = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (c) => StatefulBuilder(builder: (c, set) {
        return Consumer(builder: (c, ref, _) {
          final res = ref.watch(userSearchProvider((role: 'STUDENT', q: q.text.trim())));
          return AlertDialog(
            title: const Text('Matricular estudiante'),
            content: SizedBox(
              width: 420,
              height: 420,
              child: Column(children: [
                TextField(controller: q, decoration: const InputDecoration(prefixIcon: Icon(Icons.search_rounded), hintText: 'Buscar por nombre'), onChanged: (_) => set(() {})),
                Expanded(
                  child: res.when(
                    loading: () => const Center(child: CircularProgressIndicator()),
                    error: (e, _) => Center(child: Text('$e')),
                    data: (list) => ListView(children: [
                      for (final s in list)
                        ListTile(
                          title: Text(s['displayName'] as String),
                          subtitle: Text(s['classroom'] == null ? 'Sin aula' : '${levelLabel((s['classroom'] as Map)['level'] as String)} “${(s['classroom'] as Map)['parallel']}”'),
                          onTap: () => Navigator.pop(c, s),
                        ),
                    ]),
                  ),
                ),
              ]),
            ),
            actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Cancelar'))],
          );
        });
      }),
    );
    if (picked == null) return;
    try {
      await ref.read(apiProvider).post('/enrollments', data: {'studentId': picked['id'], 'classroomId': classroomId});
      ref.invalidate(classroomReportProvider(classroomId));
      ref.invalidate(classroomsProvider);
      if (context.mounted) _snack(context, '${picked['displayName']} matriculado/a');
    } on ApiException catch (e) {
      if (context.mounted) _snack(context, e.message);
    }
  }

  Future<void> _assign(BuildContext context, WidgetRef ref) async {
    final teachers = await ref.read(userSearchProvider((role: 'TEACHER', q: '')).future);
    if (!context.mounted) return;
    String? teacher = teachers.isEmpty ? null : teachers.first['id'] as String;
    String role = 'SUBJECT';
    String area = 'MATE';
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: const Text('Asignar docente'),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            DropdownButtonFormField<String>(
              initialValue: teacher,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Docente'),
              items: [for (final t in teachers) DropdownMenuItem(value: t['id'] as String, child: Text(t['displayName'] as String, overflow: TextOverflow.ellipsis))],
              onChanged: (v) => set(() => teacher = v),
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: role,
              decoration: const InputDecoration(labelText: 'Función'),
              items: const [DropdownMenuItem(value: 'TUTOR', child: Text('Tutor/a del curso')), DropdownMenuItem(value: 'SUBJECT', child: Text('Docente de una materia'))],
              onChanged: (v) => set(() => role = v!),
            ),
            if (role == 'SUBJECT') ...[
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: area,
                decoration: const InputDecoration(labelText: 'Materia'),
                items: [for (final e in areaNames.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
                onChanged: (v) => set(() => area = v!),
              ),
            ],
          ]),
          actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Asignar'))],
        ),
      ),
    );
    if (ok != true || teacher == null) return;
    try {
      await ref.read(apiProvider).post('/teacher-assignments', data: {'teacherId': teacher, 'classroomId': classroomId, 'role': role, if (role == 'SUBJECT') 'areaCode': area});
      ref.invalidate(classroomReportProvider(classroomId));
      ref.invalidate(classroomsProvider);
    } on ApiException catch (e) {
      if (context.mounted) _snack(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rep = ref.watch(classroomReportProvider(classroomId));
    return Scaffold(
      appBar: AppBar(
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w900)),
        actions: [
          if (admin) IconButton(tooltip: 'Asignar docente', icon: const Icon(Icons.person_add_alt_1_rounded), onPressed: () => _assign(context, ref)),
          if (admin) IconButton(tooltip: 'Matricular estudiante', icon: const Icon(Icons.group_add_rounded), onPressed: () => _enroll(context, ref)),
        ],
      ),
      body: rep.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(classroomReportProvider(classroomId))),
        data: (r) {
          final sum = r['summary'] as Map<String, dynamic>;
          final areas = (r['areas'] as List).cast<Map<String, dynamic>>();
          final students = (r['students'] as List).cast<Map<String, dynamic>>();
          final teachers = (r['teachers'] as List).cast<Map<String, dynamic>>();
          final tutor = teachers.where((t) => t['role'] == 'TUTOR').map((t) => t['name']).join(', ');
          final subjects = <String, List<String>>{};
          for (final t in teachers.where((t) => t['role'] == 'SUBJECT')) {
            (subjects[t['name'] as String] ??= []).add(areaNames[t['areaCode']] ?? '${t['areaCode']}');
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(classroomReportProvider(classroomId)),
            child: ListView(padding: const EdgeInsets.all(20), children: [
              MetricGrid(children: [
                MetricTile(emoji: '🧒', value: '${sum['students']}', label: 'Estudiantes'),
                MetricTile(emoji: '📈', value: '${sum['avgPercent'] ?? '–'}%', label: 'Avance promedio del nivel', accent: Palette.blue),
                MetricTile(emoji: '🎯', value: '${sum['avgAccuracy'] ?? '–'}%', label: 'Aciertos (30 días)'),
                MetricTile(emoji: '⚠️', value: '${sum['atRisk']}', label: 'Requieren atención', accent: (sum['atRisk'] as int) > 0 ? Palette.coralDark : Palette.green),
              ]),
              const SizedBox(height: 20),
              Section(
                'Docentes',
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(tutor.isEmpty ? 'Sin tutor asignado' : 'Tutor/a: $tutor', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                  for (final e in subjects.entries) Text('${e.key} — ${e.value.join(', ')}', style: const TextStyle(color: Palette.mute)),
                ]),
              ),
              Section(
                'Aciertos por materia',
                child: Column(children: [for (final a in areas) HBar(label: a['name'] as String, value: a['accuracy'] as num?, color: Palette.fromHex(a['color'] as String), trailing: a['accuracy'] == null ? 'Sin intentos' : '${a['accuracy']}% · ${a['attempts']} intentos')]),
              ),
              Section(
                'Estudiantes',
                child: Column(children: [
                  for (final s in students)
                    Card(
                      elevation: 0,
                      margin: const EdgeInsets.only(bottom: 8),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Palette.line, width: 2)),
                      child: ListTile(
                        leading: Text(avatarEmoji[s['avatar']] ?? '🙂', style: const TextStyle(fontSize: 30)),
                        title: Text(s['name'] as String, style: const TextStyle(fontWeight: FontWeight.w800)),
                        subtitle: Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            ClipRRect(borderRadius: BorderRadius.circular(6), child: LinearProgressIndicator(value: (s['percent'] as int) / 100, minHeight: 8, backgroundColor: Palette.line, color: Palette.blue)),
                            const SizedBox(height: 4),
                            Text('${s['percent']}% del nivel · ${s['accuracy'] == null ? 'sin práctica reciente' : '${s['accuracy']}% aciertos'} · ${s['minutes7d']} min/7d · 🔥${s['streak']}', style: const TextStyle(fontSize: 12.5)),
                            if (s['risk'] != null) Padding(padding: const EdgeInsets.only(top: 4), child: RiskChip('${s['risk']}'.toUpperCase())),
                          ]),
                        ),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportPage(studentId: s['id'] as String, name: s['name'] as String))),
                      ),
                    ),
                ]),
              ),
            ]),
          );
        },
      ),
    );
  }
}
