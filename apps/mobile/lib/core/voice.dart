import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart';

/// Lectura en voz alta con voz suave y pausada, pensada para lectores principiantes.
class VoiceService {
  final FlutterTts _tts = FlutterTts();
  bool _ready = false;
  bool enabled = true;

  Future<void> _init() async {
    if (_ready) return;
    try {
      await _tts.setSpeechRate(0.4);
      await _tts.setPitch(1.15);
      await _tts.awaitSpeakCompletion(true);
    } catch (_) {}
    _ready = true;
  }

  Future<void> speak(String text, {String lang = 'es-EC'}) async {
    if (!enabled || text.trim().isEmpty) return;
    try {
      await _init();
      await _tts.stop();
      final langs = lang.startsWith('es') ? ['es-EC', 'es-MX', 'es-US', 'es-ES'] : [lang];
      for (final l in langs) {
        if (await _tts.isLanguageAvailable(l) == true) {
          await _tts.setLanguage(l);
          break;
        }
      }
      await _tts.speak(text);
    } catch (_) {
      // Sin motor de voz: la app sigue funcionando con texto.
    }
  }

  Future<void> stop() async {
    try {
      await _tts.stop();
    } catch (_) {}
  }
}

/// Reconocimiento de voz para practicar pronunciación. Si no está disponible, la actividad lo indica con elegancia.
class ListenService {
  final SpeechToText _stt = SpeechToText();
  bool? _available;

  Future<bool> get available async => _available ??= await _stt.initialize(onError: (_) {});

  Future<void> listen(String lang, void Function(String words, bool done) onResult) async {
    if (!await available) return;
    await _stt.listen(
      listenOptions: SpeechListenOptions(localeId: lang.replaceAll('-', '_'), listenFor: const Duration(seconds: 6), pauseFor: const Duration(seconds: 2)),
      onResult: (r) => onResult(r.recognizedWords, r.finalResult),
    );
  }

  Future<void> stop() => _stt.stop();
  bool get isListening => _stt.isListening;
}

/// Compara lo escuchado con la palabra objetivo tolerando acentos, mayúsculas y pequeñas diferencias.
bool pronunciationMatches(String heard, String target) {
  String n(String s) => s
      .toLowerCase()
      .replaceAll(RegExp('[áàä]'), 'a')
      .replaceAll(RegExp('[éèë]'), 'e')
      .replaceAll(RegExp('[íìï]'), 'i')
      .replaceAll(RegExp('[óòö]'), 'o')
      .replaceAll(RegExp('[úùü]'), 'u')
      .replaceAll(RegExp(r'[^a-zñ0-9 ]'), '')
      .trim();
  final h = n(heard), t = n(target);
  if (h.isEmpty) return false;
  if (h.contains(t)) return true;
  return _distance(h, t) <= (t.length <= 4 ? 1 : 2);
}

int _distance(String a, String b) {
  final dp = List.generate(a.length + 1, (i) => List<int>.filled(b.length + 1, 0));
  for (var i = 0; i <= a.length; i++) {
    dp[i][0] = i;
  }
  for (var j = 0; j <= b.length; j++) {
    dp[0][j] = j;
  }
  for (var i = 1; i <= a.length; i++) {
    for (var j = 1; j <= b.length; j++) {
      final c = a[i - 1] == b[j - 1] ? 0 : 1;
      dp[i][j] = [dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + c].reduce((x, y) => x < y ? x : y);
    }
  }
  return dp[a.length][b.length];
}
