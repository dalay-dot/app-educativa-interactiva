import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';
import '../shared/student_report.dart';
import 'admin_utils.dart';

class AdminUsers extends ConsumerStatefulWidget {
  const AdminUsers({super.key});
  @override
  ConsumerState<AdminUsers> createState() => _AdminUsersState();
}

class _AdminUsersState extends ConsumerState<AdminUsers> {
  String? role;
  String q = '';
  final search = TextEditingController();

  ({String? role, String q}) get filter => (role: role, q: q);

  Future<void> _create() async {
    String r = role ?? 'STUDENT';
    final name = TextEditingController();
    final user = TextEditingController();
    final email = TextEditingController();
    String? classroom;
    final years = await ref.read(yearsProvider.future);
    final current = years.where((y) => y['isCurrent'] == true).toList();
    final rooms = current.isEmpty ? <Map<String, dynamic>>[] : await ref.read(classroomsProvider(current.first['id'] as String).future);
    if (!mounted) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: const Text('Nuevo usuario'),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              DropdownButtonFormField<String>(
                initialValue: r,
                decoration: const InputDecoration(labelText: 'Rol'),
                items: [for (final e in roleLabels.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
                onChanged: (v) => set(() => r = v!),
              ),
              TextField(controller: name, decoration: const InputDecoration(labelText: 'Nombre completo')),
              TextField(controller: user, autocorrect: false, decoration: const InputDecoration(labelText: 'Usuario', helperText: 'minúsculas, números, . _ -')),
              if (r != 'STUDENT') TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Correo (opcional)')),
              if (r == 'STUDENT')
                DropdownButtonFormField<String>(
                  initialValue: classroom,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Aula (año vigente)'),
                  items: [for (final x in rooms) DropdownMenuItem(value: x['id'] as String, child: Text('${levelLabel(x['level'] as String)} “${x['parallel']}”'))],
                  onChanged: (v) => set(() => classroom = v),
                ),
            ]),
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Crear'))],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    await guarded(context, () async {
      final res = await ref.read(apiProvider).post('/users', data: {
        'role': r, 'displayName': name.text.trim(), 'username': user.text.trim(),
        if (email.text.trim().isNotEmpty) 'email': email.text.trim(),
        if (r == 'STUDENT' && classroom != null) 'classroomId': classroom,
      }) as Map<String, dynamic>;
      ref.invalidate(userSearchProvider);
      if (mounted) await showPassword(context, 'Contraseña inicial de ${res['username']}', res['initialPassword'] as String);
    });
  }

  Future<void> _action(Map<String, dynamic> u, String a) async {
    final api = ref.read(apiProvider);
    if (a == 'reset') {
      await guarded(context, () async {
        final r = await api.post('/users/${u['id']}/reset-password') as Map<String, dynamic>;
        if (mounted) await showPassword(context, 'Nueva contraseña de ${u['username']}', r['initialPassword'] as String);
      });
    } else if (a == 'toggle') {
      await guarded(context, () async {
        await api.patch('/users/${u['id']}', data: {'active': !(u['active'] as bool)});
        ref.invalidate(userSearchProvider);
      });
    } else if (a == 'report') {
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportPage(studentId: u['id'] as String, name: u['displayName'] as String)));
    } else if (a == 'link') {
      final students = await ref.read(userSearchProvider((role: 'STUDENT', q: '')).future);
      if (!mounted) return;
      final picked = await showDialog<String>(
        context: context,
        builder: (c) => SimpleDialog(
          title: const Text('Vincular con estudiante'),
          children: [for (final s in students) SimpleDialogOption(onPressed: () => Navigator.pop(c, s['id'] as String), child: Text(s['displayName'] as String, style: const TextStyle(fontSize: 17)))],
        ),
      );
      if (picked == null || !mounted) return;
      await guarded(context, () async {
        await api.post('/guardian-links', data: {'guardianId': u['id'], 'studentId': picked});
        if (mounted) snack(context, 'Vinculado');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final users = ref.watch(userSearchProvider(filter));
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(onPressed: _create, icon: const Icon(Icons.person_add_rounded), label: const Text('Nuevo')),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
          child: TextField(
            controller: search,
            decoration: const InputDecoration(prefixIcon: Icon(Icons.search_rounded), hintText: 'Buscar por nombre o usuario'),
            textInputAction: TextInputAction.search,
            onSubmitted: (v) => setState(() => q = v.trim()),
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(children: [
            Padding(padding: const EdgeInsets.only(right: 6), child: ChoiceChip(label: const Text('Todos'), selected: role == null, onSelected: (_) => setState(() => role = null))),
            for (final e in roleLabels.entries) Padding(padding: const EdgeInsets.only(right: 6), child: ChoiceChip(label: Text(e.value), selected: role == e.key, onSelected: (_) => setState(() => role = e.key))),
          ]),
        ),
        Expanded(
          child: users.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(userSearchProvider)),
            data: (list) => ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 90),
              itemCount: list.length,
              itemBuilder: (c, i) {
                final u = list[i];
                final cls = u['classroom'] as Map?;
                return Card(
                  elevation: 0,
                  margin: const EdgeInsets.only(bottom: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Palette.line, width: 2)),
                  child: ListTile(
                    title: Text('${u['displayName']}', style: TextStyle(fontWeight: FontWeight.w800, color: u['active'] == true ? Palette.ink : Palette.mute)),
                    subtitle: Text('${roleLabels[u['role']]} · ${u['username']}${cls == null ? '' : ' · ${levelLabel(cls['level'] as String)} “${cls['parallel']}”'}${u['isDemo'] == true ? ' · demo' : ''}'),
                    trailing: PopupMenuButton<String>(
                      onSelected: (a) => _action(u, a),
                      itemBuilder: (_) => [
                        if (u['role'] == 'STUDENT') const PopupMenuItem(value: 'report', child: Text('Ver informe e histórico')),
                        if (u['role'] == 'GUARDIAN') const PopupMenuItem(value: 'link', child: Text('Vincular con estudiante')),
                        const PopupMenuItem(value: 'reset', child: Text('Restablecer contraseña')),
                        PopupMenuItem(value: 'toggle', child: Text(u['active'] == true ? 'Desactivar' : 'Activar')),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ),
      ]),
    );
  }
}
