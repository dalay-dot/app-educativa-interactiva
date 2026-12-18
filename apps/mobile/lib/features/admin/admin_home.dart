import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';

class AdminHome extends ConsumerStatefulWidget {
  const AdminHome({super.key});
  @override
  ConsumerState<AdminHome> createState() => _AdminHomeState();
}

class _AdminHomeState extends ConsumerState<AdminHome> {
  int tab = 0;

  @override
  Widget build(BuildContext context) {
    const pages = [_Overview(), _Users(), _Classrooms()];
    return Scaffold(
      appBar: AppBar(
        title: const Text('Administración', style: TextStyle(fontWeight: FontWeight.w900)),
        actions: [IconButton(tooltip: 'Cerrar sesión', icon: const Icon(Icons.logout_rounded), onPressed: () => ref.read(sessionProvider.notifier).logout())],
      ),
      body: pages[tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (i) => setState(() => tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.insights_rounded), label: 'Resumen'),
          NavigationDestination(icon: Icon(Icons.people_alt_rounded), label: 'Usuarios'),
          NavigationDestination(icon: Icon(Icons.meeting_room_rounded), label: 'Aulas'),
        ],
      ),
    );
  }
}

class _Overview extends ConsumerWidget {
  const _Overview();

  Widget _tile(String emoji, String value, String label) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: Palette.line, width: 2)),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Text(emoji, style: const TextStyle(fontSize: 30)),
          Text(value, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w900)),
          Text(label, textAlign: TextAlign.center, style: const TextStyle(color: Palette.mute)),
        ]),
      );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final o = ref.watch(overviewProvider);
    return o.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(overviewProvider)),
      data: (d) {
        final users = (d['usersByRole'] as Map).cast<String, dynamic>();
        return RefreshIndicator(
          onRefresh: () async => ref.invalidate(overviewProvider),
          child: ListView(padding: const EdgeInsets.all(20), children: [
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.35,
              children: [
                _tile('🧒', '${users['STUDENT'] ?? 0}', 'Estudiantes activos'),
                _tile('👪', '${users['GUARDIAN'] ?? 0}', 'Representantes'),
                _tile('📈', '${d['activeStudents7d']}', 'Usaron la app (7 días)'),
                _tile('⏱️', '${d['minutes7d']} min', 'Tiempo total (7 días)'),
                _tile('✅', '${d['attempts7d']}', 'Lecciones completadas (7 días)'),
                _tile('⭐', '${d['avgStars7d'] ?? '—'}', 'Estrellas promedio'),
              ],
            ),
          ]),
        );
      },
    );
  }
}

class _Users extends ConsumerStatefulWidget {
  const _Users();
  @override
  ConsumerState<_Users> createState() => _UsersState();
}

class _UsersState extends ConsumerState<_Users> {
  String? role;

  Future<void> _showPassword(String title, String pass) => showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(title),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            const Text('Entrégala de forma privada. No se volverá a mostrar.'),
            const SizedBox(height: 12),
            SelectableText(pass, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w900, letterSpacing: 2)),
          ]),
          actions: [
            TextButton(onPressed: () => Clipboard.setData(ClipboardData(text: pass)), child: const Text('Copiar')),
            TextButton(onPressed: () => Navigator.pop(c), child: const Text('Listo')),
          ],
        ),
      );

  Future<void> _create() async {
    final rooms = await ref.read(classroomsProvider.future).catchError((_) => <Map<String, dynamic>>[]);
    if (!mounted) return;
    final form = await showDialog<Map<String, dynamic>>(context: context, builder: (c) => _CreateUserDialog(rooms: rooms));
    if (form == null) return;
    try {
      final r = await ref.read(apiProvider).post('/users', data: form) as Map<String, dynamic>;
      ref.invalidate(usersProvider);
      if (mounted) await _showPassword('Contraseña inicial de ${r['username']}', r['initialPassword'] as String);
    } on ApiException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Future<void> _action(Map<String, dynamic> u, String a) async {
    final api = ref.read(apiProvider);
    try {
      if (a == 'reset') {
        final r = await api.post('/users/${u['id']}/reset-password') as Map<String, dynamic>;
        if (mounted) await _showPassword('Nueva contraseña de ${u['username']}', r['initialPassword'] as String);
      } else if (a == 'toggle') {
        await api.patch('/users/${u['id']}', data: {'active': !(u['active'] as bool)});
        ref.invalidate(usersProvider);
      } else if (a == 'link') {
        final students = await ref.read(usersProvider('STUDENT').future);
        if (!mounted) return;
        final picked = await showDialog<String>(
          context: context,
          builder: (c) => SimpleDialog(
            title: const Text('Vincular con estudiante'),
            children: [for (final s in students) SimpleDialogOption(onPressed: () => Navigator.pop(c, s['id'] as String), child: Text(s['displayName'] as String, style: const TextStyle(fontSize: 18)))],
          ),
        );
        if (picked != null) {
          await api.post('/guardian-links', data: {'guardianId': u['id'], 'studentId': picked});
          if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Vinculado')));
        }
      }
    } on ApiException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final users = ref.watch(usersProvider(role));
    const roleLabels = {'ADMIN': 'Administradores', 'GUARDIAN': 'Representantes', 'STUDENT': 'Estudiantes'};
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(onPressed: _create, icon: const Icon(Icons.person_add_alt_1_rounded), label: const Text('Nuevo usuario')),
      body: Column(children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Row(children: [
            Padding(padding: const EdgeInsets.only(right: 8), child: ChoiceChip(label: const Text('Todos'), selected: role == null, onSelected: (_) => setState(() => role = null))),
            for (final e in roleLabels.entries) Padding(padding: const EdgeInsets.only(right: 8), child: ChoiceChip(label: Text(e.value), selected: role == e.key, onSelected: (_) => setState(() => role = e.key))),
          ]),
        ),
        Expanded(
          child: users.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(usersProvider)),
            data: (list) => ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
              itemCount: list.length,
              itemBuilder: (_, i) {
                final u = list[i];
                final active = u['active'] as bool;
                return Card(
                  color: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Palette.line, width: 2)),
                  child: ListTile(
                    title: Text(u['displayName'] as String, style: TextStyle(fontWeight: FontWeight.w800, decoration: active ? null : TextDecoration.lineThrough)),
                    subtitle: Text('@${u['username']} · ${roleLabels[u['role']] ?? u['role']}'),
                    trailing: PopupMenuButton<String>(
                      onSelected: (a) => _action(u, a),
                      itemBuilder: (_) => [
                        const PopupMenuItem(value: 'reset', child: Text('Restablecer contraseña')),
                        PopupMenuItem(value: 'toggle', child: Text(active ? 'Desactivar' : 'Activar')),
                        if (u['role'] == 'GUARDIAN') const PopupMenuItem(value: 'link', child: Text('Vincular con estudiante')),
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

class _CreateUserDialog extends StatefulWidget {
  const _CreateUserDialog({required this.rooms});
  final List<Map<String, dynamic>> rooms;
  @override
  State<_CreateUserDialog> createState() => _CreateUserDialogState();
}

class _CreateUserDialogState extends State<_CreateUserDialog> {
  String role = 'STUDENT';
  String? room;
  final username = TextEditingController();
  final name = TextEditingController();
  String? error;

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: const Text('Nuevo usuario'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            DropdownButtonFormField<String>(
              initialValue: role,
              items: const [
                DropdownMenuItem(value: 'STUDENT', child: Text('Estudiante')),
                DropdownMenuItem(value: 'GUARDIAN', child: Text('Representante')),
                DropdownMenuItem(value: 'ADMIN', child: Text('Administrador')),
              ],
              onChanged: (v) => setState(() => role = v!),
              decoration: const InputDecoration(labelText: 'Rol'),
            ),
            const SizedBox(height: 10),
            TextField(controller: name, decoration: const InputDecoration(labelText: 'Nombre completo')),
            const SizedBox(height: 10),
            TextField(controller: username, autocorrect: false, decoration: const InputDecoration(labelText: 'Usuario (minúsculas)')),
            if (role == 'STUDENT') ...[
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: room,
                items: [for (final r in widget.rooms) DropdownMenuItem(value: r['id'] as String, child: Text('${levelLabel(r['level'] as String)} ${r['parallel']}'))],
                onChanged: (v) => setState(() => room = v),
                decoration: const InputDecoration(labelText: 'Aula'),
              ),
            ],
            if (error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(error!, style: const TextStyle(color: Colors.red))),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancelar')),
          TextButton(
            onPressed: () {
              if (name.text.trim().length < 2 || !RegExp(r'^[a-z0-9._-]{3,40}$').hasMatch(username.text.trim())) {
                setState(() => error = 'Revisa el nombre y el usuario (3-40 letras minúsculas, números . _ -)');
                return;
              }
              if (role == 'STUDENT' && room == null) {
                setState(() => error = 'Elige un aula');
                return;
              }
              Navigator.pop(context, {'role': role, 'displayName': name.text.trim(), 'username': username.text.trim(), if (role == 'STUDENT') 'classroomId': room});
            },
            child: const Text('Crear'),
          ),
        ],
      );
}

class _Classrooms extends ConsumerWidget {
  const _Classrooms();

  Future<void> _create(BuildContext context, WidgetRef ref) async {
    String level = 'INICIAL_1';
    final parallel = TextEditingController(text: 'A');
    final year = TextEditingController(text: '${DateTime.now().year}-${DateTime.now().year + 1}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: const Text('Nueva aula'),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            DropdownButtonFormField<String>(initialValue: level, items: [for (final e in levelLabels.entries) DropdownMenuItem(value: e.key, child: Text(e.value))], onChanged: (v) => set(() => level = v!), decoration: const InputDecoration(labelText: 'Nivel')),
            const SizedBox(height: 10),
            TextField(controller: parallel, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Paralelo (A, B…)')),
            const SizedBox(height: 10),
            TextField(controller: year, decoration: const InputDecoration(labelText: 'Año lectivo (2026-2027)')),
          ]),
          actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Crear'))],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await ref.read(apiProvider).post('/classrooms', data: {'level': level, 'parallel': parallel.text.trim().toUpperCase(), 'schoolYear': year.text.trim()});
      ref.invalidate(classroomsProvider);
    } on ApiException catch (e) {
      if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rooms = ref.watch(classroomsProvider);
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(icon: const Icon(Icons.add_rounded), label: const Text('Nueva aula'), onPressed: () => _create(context, ref)),
      body: rooms.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(classroomsProvider)),
        data: (list) => ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 90), children: [
          for (final r in list)
            Card(
              color: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Palette.line, width: 2)),
              child: ListTile(
                title: Text('${levelLabel(r['level'] as String)} · paralelo ${r['parallel']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                subtitle: Text('${r['schoolYear']} · ${(r['_count'] as Map)['students']} estudiantes'),
              ),
            ),
        ]),
      ),
    );
  }
}
