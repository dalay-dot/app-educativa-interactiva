import 'package:flutter/material.dart';
import '../../../core/theme.dart';
import 'common.dart';

class OrderActivity extends StatefulWidget {
  const OrderActivity({super.key, required this.config, required this.onChanged, required this.onSpeak});
  final Map<String, dynamic> config;
  final ResultChanged onChanged;
  final void Function(String text, {String? lang}) onSpeak;
  @override
  State<OrderActivity> createState() => _OrderActivityState();
}

class _OrderActivityState extends State<OrderActivity> {
  late final List<String> answer = (widget.config['answer'] as List).cast<String>();
  late final List<String> remaining = (widget.config['items'] as List).cast<String>().toList();
  final List<String> placed = [];

  void _update() {
    setState(() {});
    if (remaining.isEmpty) {
      var ok = placed.length == answer.length;
      for (var i = 0; ok && i < answer.length; i++) {
        ok = placed[i] == answer[i];
      }
      widget.onChanged(ActivityResult(correct: ok, correction: answer.join(widget.config['lang'] == 'en-US' ? '' : ' ')));
    } else {
      widget.onChanged(null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final prompt = widget.config['prompt'] as String;
    final speak = widget.config['speak'] as String?;
    return ListView(padding: const EdgeInsets.all(20), children: [
      PromptHeader(prompt: prompt, onSpeak: () => widget.onSpeak(speak ?? prompt, lang: widget.config['lang'] as String?)),
      VisualStimulus(widget.config['visual'] as String?),
      Container(
        constraints: const BoxConstraints(minHeight: 84),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: Palette.line, width: 2)),
        child: Wrap(spacing: 10, runSpacing: 10, children: [
          for (var i = 0; i < placed.length; i++) _chip(placed[i], Palette.blue, () {
            remaining.add(placed.removeAt(i));
            _update();
          }),
          if (placed.isEmpty) const Padding(padding: EdgeInsets.all(14), child: Text('Toca las piezas para ponerlas aquí', style: TextStyle(color: Palette.mute, fontSize: 16))),
        ]),
      ),
      const SizedBox(height: 22),
      Wrap(spacing: 10, runSpacing: 10, alignment: WrapAlignment.center, children: [
        for (var i = 0; i < remaining.length; i++) _chip(remaining[i], Palette.sun, () {
          placed.add(remaining.removeAt(i));
          _update();
        }),
      ]),
    ]);
  }

  Widget _chip(String t, Color c, VoidCallback onTap) => Semantics(
        button: true,
        label: t,
        child: GestureDetector(
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minWidth: 60, minHeight: 56),
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
            decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(16), boxShadow: [BoxShadow(color: Palette.darken(c), offset: const Offset(0, 4))]),
            alignment: Alignment.center,
            child: Text(t, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: c == Palette.sun ? Palette.ink : Colors.white)),
          ),
        ),
      );
}
