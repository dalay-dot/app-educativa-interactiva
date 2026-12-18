import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import '../../widgets/states.dart';
import 'repo.dart';

class ProfilePage extends ConsumerWidget {
  const ProfilePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final me = ref.watch(meProvider);
    final voice = ref.watch(voiceProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Mi perfil', style: TextStyle(fontWeight: FontWeight.w900))),
      body: me.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(meProvider)),
        data: (d) {
          final owned = {for (final b in (d['badges'] as List)) b['badge'] as String};
          return ListView(padding: const EdgeInsets.all(20), children: [
            Center(child: Text(avatarEmoji[d['avatar']] ?? '🙂', style: const TextStyle(fontSize: 84))),
            Center(child: Text(d['displayName'] as String, style: Theme.of(context).textTheme.headlineMedium)),
            const SizedBox(height: 14),
            Wrap(alignment: WrapAlignment.center, spacing: 12, children: [
              StatPill(emoji: '🔥', value: '${d['streak']} días', label: 'Racha'),
              StatPill(emoji: '⭐', value: '${d['xp']}', label: 'Puntos'),
              StatPill(emoji: '🧊', value: '${d['freezes']}', label: 'Comodines de racha'),
            ]),
            const SizedBox(height: 26),
            const Text('Mis insignias', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
            const SizedBox(height: 10),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              childAspectRatio: 2.1,
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              children: [
                for (final e in badgeInfo.entries)
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(color: owned.contains(e.key) ? Colors.white : const Color(0xFFEFE9DB), borderRadius: BorderRadius.circular(16), border: Border.all(color: owned.contains(e.key) ? Palette.sun : Palette.line, width: 2)),
                    child: Row(children: [
                      Opacity(opacity: owned.contains(e.key) ? 1 : .35, child: Text(e.value.$1, style: const TextStyle(fontSize: 30))),
                      const SizedBox(width: 8),
                      Expanded(child: Text(e.value.$2, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: owned.contains(e.key) ? Palette.ink : Palette.mute))),
                    ]),
                  ),
              ],
            ),
            const SizedBox(height: 26),
            SwitchListTile(
              value: voice.enabled,
              onChanged: (v) {
                voice.enabled = v;
                (context as Element).markNeedsBuild();
              },
              title: const Text('Voz que lee en voz alta', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(height: 14),
            ChunkyButton(
              label: 'Salir (para adultos)',
              color: Palette.coral,
              onPressed: () async {
                if (await parentalGate(context)) {
                  await ref.read(sessionProvider.notifier).logout();
                  if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
                }
              },
            ),
          ]);
        },
      ),
    );
  }
}
