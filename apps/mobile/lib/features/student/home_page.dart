import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/labels.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import '../../widgets/states.dart';
import 'area_page.dart';
import 'profile_page.dart';
import 'repo.dart';

class StudentHome extends ConsumerStatefulWidget {
  const StudentHome({super.key});
  @override
  ConsumerState<StudentHome> createState() => _StudentHomeState();
}

class _StudentHomeState extends ConsumerState<StudentHome> {
  @override
  void initState() {
    super.initState();
    // Envía en segundo plano lo que quedó pendiente de la última vez sin internet.
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ref.read(studentRepoProvider).flush();
      ref.invalidate(meProvider);
      ref.invalidate(mapProvider);
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(sessionProvider);
    final user = s is SessionActive ? s.user : null;
    final map = ref.watch(mapProvider);
    final me = ref.watch(meProvider);

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(mapProvider);
            ref.invalidate(meProvider);
            await ref.read(mapProvider.future);
          },
          child: CustomScrollView(slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
                child: Row(children: [
                  GestureDetector(
                    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ProfilePage())),
                    child: Semantics(
                      button: true,
                      label: 'Mi perfil',
                      child: Container(
                        width: 58,
                        height: 58,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: Palette.sun, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 3), boxShadow: const [BoxShadow(color: Palette.sunDark, offset: Offset(0, 4))]),
                        child: Text(avatarEmoji[user?.avatar] ?? '🙂', style: const TextStyle(fontSize: 30)),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(child: Text('¡Hola, ${user?.displayName.split(' ').first ?? ''}!', style: Theme.of(context).textTheme.titleLarge, maxLines: 1, overflow: TextOverflow.ellipsis)),
                  me.maybeWhen(
                    data: (d) => Row(children: [StatPill(emoji: '🔥', value: '${d['streak']}', label: 'Racha'), const SizedBox(width: 8), StatPill(emoji: '⭐', value: '${d['xp']}', label: 'Puntos')]),
                    orElse: () => const SizedBox.shrink(),
                  ),
                ]),
              ),
            ),
            map.when(
              loading: () => const SliverFillRemaining(child: Center(child: CircularProgressIndicator())),
              error: (e, _) => SliverFillRemaining(child: FriendlyError(error: e, onRetry: () => ref.invalidate(mapProvider))),
              data: (m) {
                final areas = (m['areas'] as List).cast<Map<String, dynamic>>();
                if (areas.isEmpty) {
                  return const SliverFillRemaining(child: Center(child: Padding(padding: EdgeInsets.all(28), child: Text('Pronto tendrás nuevas aventuras aquí 🌱', textAlign: TextAlign.center, style: TextStyle(fontSize: 22)))));
                }
                return SliverPadding(
                  padding: const EdgeInsets.all(20),
                  sliver: SliverList.separated(
                    itemCount: areas.length + 1,
                    separatorBuilder: (_, __) => const SizedBox(height: 14),
                    itemBuilder: (_, i) {
                      if (i == 0) return Text('Elige tu aventura de hoy · ${levelLabel(m['level'] as String?)}', style: const TextStyle(fontSize: 18, color: Palette.mute, fontWeight: FontWeight.w700));
                      return _AreaCard(area: areas[i - 1]);
                    },
                  ),
                );
              },
            ),
          ]),
        ),
      ),
    );
  }
}

class _AreaCard extends StatelessWidget {
  const _AreaCard({required this.area});
  final Map<String, dynamic> area;

  @override
  Widget build(BuildContext context) {
    final color = Palette.fromHex(area['color'] as String);
    final lessons = [for (final u in area['units'] as List) ...(u['lessons'] as List)];
    final done = lessons.where((l) => l['state'] == 'completed').length;
    final progress = lessons.isEmpty ? 0.0 : done / lessons.length;
    return Semantics(
      button: true,
      label: '${area['name']}, $done de ${lessons.length} lecciones',
      child: GestureDetector(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => AreaPage(areaCode: area['code'] as String))),
        child: Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(26), boxShadow: [BoxShadow(color: Palette.darken(color), offset: const Offset(0, 6))]),
          child: Row(children: [
            Container(
              width: 76,
              height: 76,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: Colors.white.withValues(alpha: .25), shape: BoxShape.circle),
              child: Text(areaEmoji[area['icon']] ?? '📚', style: const TextStyle(fontSize: 42)),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(area['name'] as String, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900, height: 1.1)),
                const SizedBox(height: 10),
                ClipRRect(borderRadius: BorderRadius.circular(8), child: LinearProgressIndicator(value: progress, minHeight: 12, backgroundColor: Colors.white.withValues(alpha: .3), color: Colors.white)),
                const SizedBox(height: 6),
                Text('$done de ${lessons.length} lecciones', style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w700)),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}
