import 'package:flutter/material.dart';
import '../../../core/theme.dart';

class ActivityResult {
  const ActivityResult({required this.correct, this.correction});
  final bool correct;
  /// Texto que se muestra cuando se falla, para aprender de la respuesta correcta.
  final String? correction;
}

typedef ResultChanged = void Function(ActivityResult? result);

/// Emoji o texto grande que acompaña al enunciado (conteos, dibujos, patrones).
class VisualStimulus extends StatelessWidget {
  const VisualStimulus(this.text, {super.key});
  final String? text;
  @override
  Widget build(BuildContext context) {
    if (text == null || text!.isEmpty) return const SizedBox.shrink();
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 20),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22), border: Border.all(color: Palette.line, width: 2)),
      child: FittedBox(fit: BoxFit.scaleDown, child: Text(text!, style: const TextStyle(fontSize: 54, height: 1.25), textAlign: TextAlign.center)),
    );
  }
}

class PromptHeader extends StatelessWidget {
  const PromptHeader({super.key, required this.prompt, this.onSpeak});
  final String prompt;
  final VoidCallback? onSpeak;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: Row(children: [
          if (onSpeak != null)
            Semantics(
              button: true,
              label: 'Escuchar',
              child: InkResponse(
                onTap: onSpeak,
                radius: 34,
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: const BoxDecoration(color: Palette.blue, shape: BoxShape.circle),
                  child: const Icon(Icons.volume_up_rounded, color: Colors.white, size: 30),
                ),
              ),
            ),
          if (onSpeak != null) const SizedBox(width: 14),
          Expanded(child: Text(prompt, style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontSize: 24))),
        ]),
      );
}
