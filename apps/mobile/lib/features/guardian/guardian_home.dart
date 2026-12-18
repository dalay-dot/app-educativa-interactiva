import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/states.dart';
import '../shared/student_report.dart';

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
                      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportPage(studentId: k['id'] as String, name: k['displayName'] as String, canSetLimit: true))),
                    ),
                  ),
              ]),
      ),
    );
  }
}

