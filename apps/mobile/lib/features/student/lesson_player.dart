import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import 'activities/choose.dart';
import 'activities/common.dart';
import 'activities/match.dart';
import 'activities/order.dart';
import 'activities/say.dart';
import 'activities/sort.dart';
import 'activities/trace.dart';
import 'repo.dart';
import 'reward_page.dart';

const _praise = ['¡Muy bien!', '¡Excelente!', '¡Genial!', '¡Así se hace!', '¡Lo lograste!'];
const _encourage = ['¡Casi!', 'Buen intento', 'Vas muy bien, sigue', 'Aprender es practicar'];

class LessonPlayer extends ConsumerStatefulWidget {
  const LessonPlayer({super.key, required this.lessonId});
  final String lessonId;
  @override
  ConsumerState<LessonPlayer> createState() => _LessonPlayerState();
}

class _LessonPlayerState extends ConsumerState<LessonPlayer> {
  Map<String, dynamic>? lesson;
  String? error;
  late List<int> queue;
  final Set<int> failedOnce = {};
  final Set<int> seen = {};
  int attemptKey = 0;
  ActivityResult? result;
  bool checked = false;
  bool saving = false;
  final watch = Stopwatch();
  final rnd = Random();

  List<Map<String, dynamic>> get activities => (lesson!['activities'] as List).cast<Map<String, dynamic>>();
  int get current => queue.first;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final l = await ref.read(studentRepoProvider).lesson(widget.lessonId);
      setState(() {
        lesson = l;
        queue = List.generate((l['activities'] as List).length, (i) => i);
      });
      watch.start();
    } on ApiException catch (e) {
      setState(() => error = e.message);
    }
  }

  void _speak(String t, {String? lang}) => ref.read(voiceProvider).speak(t, lang: lang ?? 'es-EC');

  void _check() {
    final r = result!;
    setState(() => checked = true);
    _speak(r.correct ? _praise[rnd.nextInt(_praise.length)] : _encourage[rnd.nextInt(_encourage.length)]);
    if (!r.correct && seen.add(current)) {
      failedOnce.add(current);
    } else {
      seen.add(current);
    }
  }

  Future<void> _next() async {
    final r = result!;
    final idx = queue.removeAt(0);
    // Un fallo se repite una vez al final (repaso), nunca bloquea la lección.
    if (!r.correct && failedOnce.contains(idx) && !queue.contains(idx) && !_retried.contains(idx)) {
      _retried.add(idx);
      queue.add(idx);
    }
    if (queue.isEmpty) return _finish();
    setState(() {
      result = null;
      checked = false;
      attemptKey++;
    });
  }

  final Set<int> _retried = {};

  Future<void> _finish() async {
    setState(() => saving = true);
    final total = activities.length;
    final correct = total - failedOnce.length;
    try {
      final nav = Navigator.of(context);
      final res = await ref.read(studentRepoProvider).submit(lessonId: widget.lessonId, correct: correct, total: total, durationSec: watch.elapsed.inSeconds);
      if (!mounted) return;
      nav.pushReplacement(MaterialPageRoute(builder: (_) => RewardPage(result: res, correct: correct, total: total)));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        saving = false;
        error = e.message;
      });
    }
  }

  Future<bool> _confirmExit() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('¿Salir de la lección?'),
        content: const Text('Tu avance de esta lección no se guardará.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Seguir aprendiendo')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Salir')),
        ],
      ),
    );
    return ok ?? false;
  }

  @override
  Widget build(BuildContext context) {
    if (error != null && lesson == null) return _errorScaffold();
    if (lesson == null || saving) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    final a = activities[current];
    final progress = (activities.length - queue.length) / activities.length;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        if (await _confirmExit() && mounted) Navigator.of(context).pop();
      },
      child: Scaffold(
        body: SafeArea(
          child: Column(children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 8, 20, 0),
              child: Row(children: [
                IconButton(
                  tooltip: 'Salir',
                  icon: const Icon(Icons.close_rounded, size: 30),
                  onPressed: () async {
                    if (await _confirmExit() && mounted) Navigator.of(context).pop();
                  },
                ),
                Expanded(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: TweenAnimationBuilder<double>(
                      tween: Tween(begin: 0, end: progress),
                      duration: const Duration(milliseconds: 400),
                      builder: (_, v, __) => LinearProgressIndicator(value: v, minHeight: 16, backgroundColor: Palette.line, color: Palette.green),
                    ),
                  ),
                ),
              ]),
            ),
            Expanded(child: KeyedSubtree(key: ValueKey('$current-$attemptKey'), child: _activity(a))),
            _bottom(),
          ]),
        ),
      ),
    );
  }

  Widget _activity(Map<String, dynamic> a) {
    final cfg = (a['config'] as Map).cast<String, dynamic>();
    void changed(ActivityResult? r) => setState(() => result = r);
    return switch (a['type']) {
      'choose' => ChooseActivity(config: cfg, onChanged: changed, onSpeak: _speak),
      'order' => OrderActivity(config: cfg, onChanged: changed, onSpeak: _speak),
      'match' => MatchActivity(config: cfg, onChanged: changed, onSpeak: _speak),
      'sort' => SortActivity(config: cfg, onChanged: changed, onSpeak: _speak),
      'say' => SayActivity(config: cfg, onChanged: changed, onSpeak: _speak),
      'trace' => TraceActivity(config: cfg, onChanged: changed, onSpeak: _speak),
      _ => Center(child: ChunkyButton(label: 'Continuar', onPressed: () => changed(const ActivityResult(correct: true)), expand: false)),
    };
  }

  Widget _bottom() {
    if (!checked) {
      return Padding(padding: const EdgeInsets.fromLTRB(20, 8, 20, 20), child: ChunkyButton(label: 'Comprobar', onPressed: result == null ? null : _check));
    }
    final ok = result!.correct;
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 22),
      decoration: BoxDecoration(color: ok ? const Color(0xFFDDF5E9) : const Color(0xFFFFE9C7), borderRadius: const BorderRadius.vertical(top: Radius.circular(28))),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(ok ? Icons.check_circle_rounded : Icons.lightbulb_rounded, color: ok ? Palette.greenDark : Palette.sunDark, size: 34),
          const SizedBox(width: 10),
          Expanded(child: Text(ok ? '¡Muy bien!' : 'Mira la respuesta', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: ok ? Palette.greenDark : const Color(0xFF8A6500)))),
        ]),
        if (!ok && result!.correction != null) Padding(padding: const EdgeInsets.only(top: 6, left: 44), child: Text(result!.correction!, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800))),
        const SizedBox(height: 14),
        ChunkyButton(label: 'Continuar', color: ok ? Palette.green : Palette.sun, onPressed: _next),
      ]),
    );
  }

  Widget _errorScaffold() => Scaffold(
        appBar: AppBar(),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Text('🙈', style: TextStyle(fontSize: 64)),
              const SizedBox(height: 12),
              Text(error!, textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 20),
              ChunkyButton(
                label: 'Reintentar',
                expand: false,
                onPressed: () {
                  setState(() => error = null);
                  _load();
                },
              ),
            ]),
          ),
        ),
      );
}
