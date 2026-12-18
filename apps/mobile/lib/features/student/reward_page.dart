import 'package:flutter/material.dart';
import '../../core/labels.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import 'repo.dart';

class RewardPage extends StatelessWidget {
  const RewardPage({super.key, required this.result, required this.correct, required this.total});
  final SubmitResult result;
  final int correct;
  final int total;

  @override
  Widget build(BuildContext context) {
    final r = result;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(children: [
            const Spacer(),
            const Text('¡Lección terminada!', textAlign: TextAlign.center, style: TextStyle(fontSize: 34, fontWeight: FontWeight.w900)),
            const SizedBox(height: 24),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              for (var i = 0; i < 3; i++)
                TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: i < r.stars ? 1 : .0),
                  duration: Duration(milliseconds: 500 + i * 350),
                  curve: Curves.elasticOut,
                  builder: (_, v, __) => Transform.scale(
                    scale: .75 + v * .45,
                    child: Icon(Icons.star_rounded, size: 92, color: Color.lerp(Palette.line, Palette.sun, v)),
                  ),
                ),
            ]),
            const SizedBox(height: 20),
            Text('Acertaste $correct de $total a la primera', style: const TextStyle(fontSize: 20, color: Palette.mute)),
            const SizedBox(height: 22),
            Wrap(spacing: 12, runSpacing: 12, alignment: WrapAlignment.center, children: [
              if (r.xpGained > 0) StatPill(emoji: '⭐', value: '+${r.xpGained}', label: 'Puntos'),
              if (r.streak != null) StatPill(emoji: '🔥', value: '${r.streak} días', label: 'Racha'),
            ]),
            if (r.savedOffline)
              const Padding(
                padding: EdgeInsets.only(top: 18),
                child: Text('Sin internet: guardamos tu avance y lo enviaremos cuando te conectes.', textAlign: TextAlign.center, style: TextStyle(fontSize: 16, color: Palette.mute)),
              ),
            if (r.newBadges.isNotEmpty) ...[
              const SizedBox(height: 26),
              const Text('¡Nueva insignia!', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
              const SizedBox(height: 10),
              for (final b in r.newBadges)
                Padding(padding: const EdgeInsets.only(top: 6), child: Text('${badgeInfo[b]?.$1 ?? '🏅'} ${badgeInfo[b]?.$2 ?? b}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800))),
            ],
            const Spacer(),
            ChunkyButton(label: 'Continuar', onPressed: () => Navigator.of(context).pop()),
          ]),
        ),
      ),
    );
  }
}
