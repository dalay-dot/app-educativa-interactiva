import 'package:flutter/material.dart';
import '../../../core/theme.dart';
import 'common.dart';

class ChooseActivity extends StatefulWidget {
  const ChooseActivity({super.key, required this.config, required this.onChanged, required this.onSpeak});
  final Map<String, dynamic> config;
  final ResultChanged onChanged;
  final void Function(String text, {String? lang}) onSpeak;
  @override
  State<ChooseActivity> createState() => _ChooseActivityState();
}

class _ChooseActivityState extends State<ChooseActivity> {
  String? selected;

  List<Map<String, dynamic>> get options => (widget.config['options'] as List).cast<Map<String, dynamic>>();
  String get answer => widget.config['answer'] as String;
  String? get speak => widget.config['speak'] as String?;
  String? get lang => widget.config['lang'] as String?;

  @override
  void initState() {
    super.initState();
    if (widget.config['autoSpeak'] == true && speak != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => widget.onSpeak(speak!, lang: lang));
    }
  }

  void _pick(Map<String, dynamic> o) {
    setState(() => selected = o['id'] as String);
    final correct = o['id'] == answer;
    final right = options.firstWhere((x) => x['id'] == answer);
    widget.onChanged(ActivityResult(correct: correct, correction: (right['label'] ?? right['emoji']) as String?));
  }

  @override
  Widget build(BuildContext context) {
    final hasEmoji = options.any((o) => o['emoji'] != null);
    final prompt = widget.config['prompt'] as String;
    return ListView(padding: const EdgeInsets.all(20), children: [
      PromptHeader(prompt: prompt, onSpeak: () => widget.onSpeak(speak ?? prompt, lang: lang)),
      VisualStimulus(widget.config['visual'] as String?),
      if (hasEmoji)
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 14,
          crossAxisSpacing: 14,
          childAspectRatio: 1.05,
          children: [for (final o in options) _tile(o, big: true)],
        )
      else
        Column(children: [for (final o in options) Padding(padding: const EdgeInsets.only(bottom: 12), child: _tile(o))]),
    ]);
  }

  Widget _tile(Map<String, dynamic> o, {bool big = false}) {
    final sel = selected == o['id'];
    return Semantics(
      button: true,
      selected: sel,
      label: (o['label'] ?? o['id']).toString(),
      child: GestureDetector(
        onTap: () => _pick(o),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 120),
          constraints: const BoxConstraints(minHeight: 64),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: sel ? const Color(0xFFE3ECFB) : Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: sel ? Palette.blue : Palette.line, width: sel ? 3 : 2),
            boxShadow: [BoxShadow(color: sel ? Palette.blueDark : Palette.line, offset: const Offset(0, 4))],
          ),
          alignment: Alignment.center,
          child: o['emoji'] != null
              ? Text(o['emoji'] as String, style: TextStyle(fontSize: big ? 64 : 36))
              : Text(o['label'] as String, textAlign: TextAlign.center, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        ),
      ),
    );
  }
}
