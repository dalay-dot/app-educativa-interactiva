import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers.dart';
import '../../../core/theme.dart';
import '../../../core/voice.dart';
import '../../../widgets/chunky.dart';
import 'common.dart';

/// Práctica de pronunciación: escucha el modelo, repite y recibe retroalimentación visual y sonora.
class SayActivity extends ConsumerStatefulWidget {
  const SayActivity({super.key, required this.config, required this.onChanged, required this.onSpeak});
  final Map<String, dynamic> config;
  final ResultChanged onChanged;
  final void Function(String text, {String? lang}) onSpeak;
  @override
  ConsumerState<SayActivity> createState() => _SayActivityState();
}

enum _Phase { idle, listening, heard, retry, unavailable }

class _SayActivityState extends ConsumerState<SayActivity> {
  _Phase phase = _Phase.idle;
  String heard = '';
  int tries = 0;

  String get target => widget.config['target'] as String;
  String get lang => (widget.config['lang'] as String?) ?? 'es-EC';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => widget.onSpeak(target, lang: lang));
  }

  Future<void> _record() async {
    final stt = ref.read(listenProvider);
    if (!await stt.available) {
      setState(() => phase = _Phase.unavailable);
      return;
    }
    setState(() {
      phase = _Phase.listening;
      heard = '';
    });
    await stt.listen(lang, (words, done) {
      if (!mounted) return;
      setState(() => heard = words);
      if (done) _evaluate(words);
    });
  }

  void _evaluate(String words) {
    tries++;
    if (pronunciationMatches(words, target)) {
      setState(() => phase = _Phase.heard);
      widget.onChanged(ActivityResult(correct: true));
    } else if (tries >= 3) {
      // Tras tres intentos se celebra el esfuerzo y se avanza: la voz nunca debe frustrar.
      setState(() => phase = _Phase.heard);
      widget.onChanged(ActivityResult(correct: false, correction: target));
    } else {
      setState(() => phase = _Phase.retry);
    }
  }

  void _skip() {
    widget.onChanged(ActivityResult(correct: true));
    setState(() => phase = _Phase.heard);
  }

  @override
  Widget build(BuildContext context) {
    final prompt = widget.config['prompt'] as String;
    return ListView(padding: const EdgeInsets.all(20), children: [
      PromptHeader(prompt: prompt, onSpeak: () => widget.onSpeak(target, lang: lang)),
      VisualStimulus(widget.config['visual'] as String?),
      Center(child: Text(target, style: const TextStyle(fontSize: 44, fontWeight: FontWeight.w900, color: Palette.blue))),
      const SizedBox(height: 28),
      Center(
        child: Semantics(
          button: true,
          label: 'Hablar',
          child: GestureDetector(
            onTap: phase == _Phase.listening ? null : _record,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: phase == _Phase.listening ? 128 : 112,
              height: phase == _Phase.listening ? 128 : 112,
              decoration: BoxDecoration(
                color: phase == _Phase.listening ? Palette.coral : Palette.blue,
                shape: BoxShape.circle,
                boxShadow: [BoxShadow(color: phase == _Phase.listening ? Palette.coralDark : Palette.blueDark, offset: const Offset(0, 6))],
              ),
              child: Icon(phase == _Phase.listening ? Icons.graphic_eq_rounded : Icons.mic_rounded, color: Colors.white, size: 56),
            ),
          ),
        ),
      ),
      const SizedBox(height: 18),
      Center(child: Text(_message(), textAlign: TextAlign.center, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700))),
      if (heard.isNotEmpty && phase != _Phase.heard) Center(child: Text('Escuché: "$heard"', style: const TextStyle(color: Palette.mute, fontSize: 16))),
      const SizedBox(height: 24),
      if (phase == _Phase.unavailable || phase == _Phase.retry)
        ChunkyButton(label: phase == _Phase.unavailable ? 'Ya lo dije en voz alta' : 'Seguir sin micrófono', color: Palette.sun, onPressed: _skip, height: 52),
    ]);
  }

  String _message() => switch (phase) {
        _Phase.idle => 'Toca el micrófono y di la palabra',
        _Phase.listening => 'Te escucho…',
        _Phase.heard => '¡Muy bien dicho! 🎉',
        _Phase.retry => 'Casi. Escucha otra vez e inténtalo de nuevo',
        _Phase.unavailable => 'No puedo usar el micrófono. Di la palabra en voz alta.',
      };
}
