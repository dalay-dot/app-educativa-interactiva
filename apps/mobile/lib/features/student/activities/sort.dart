import 'package:flutter/material.dart';
import '../../../core/theme.dart';
import 'common.dart';

class SortActivity extends StatefulWidget {
  const SortActivity({super.key, required this.config, required this.onChanged, required this.onSpeak});
  final Map<String, dynamic> config;
  final ResultChanged onChanged;
  final void Function(String text, {String? lang}) onSpeak;
  @override
  State<SortActivity> createState() => _SortActivityState();
}

class _SortActivityState extends State<SortActivity> {
  late final items = (widget.config['items'] as List).cast<Map<String, dynamic>>();
  late final bins = (widget.config['bins'] as List).cast<Map<String, dynamic>>();
  int index = 0;
  int mistakes = 0;
  bool? lastOk;

  void _choose(String bin) {
    if (index >= items.length) return;
    final ok = items[index]['bin'] == bin;
    if (!ok) mistakes++;
    setState(() => lastOk = ok);
    Future.delayed(const Duration(milliseconds: 500), () {
      if (!mounted) return;
      setState(() {
        index++;
        lastOk = null;
      });
      if (index >= items.length) widget.onChanged(ActivityResult(correct: mistakes == 0, correction: 'Revisa a qué grupo pertenece cada cosa'));
    });
  }

  @override
  Widget build(BuildContext context) {
    final prompt = widget.config['prompt'] as String;
    if (index >= items.length) {
      return const Center(child: Text('¡Todo clasificado! 🎉', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800)));
    }
    final it = items[index];
    return ListView(padding: const EdgeInsets.all(20), children: [
      PromptHeader(prompt: prompt, onSpeak: () => widget.onSpeak(prompt)),
      Text('${index + 1} de ${items.length}', style: const TextStyle(color: Palette.mute, fontSize: 16)),
      const SizedBox(height: 12),
      AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(vertical: 28),
        decoration: BoxDecoration(
          color: lastOk == null ? Colors.white : lastOk! ? const Color(0xFFDDF5E9) : const Color(0xFFFFE3DF),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: lastOk == null ? Palette.line : lastOk! ? Palette.green : Palette.coral, width: 3),
        ),
        child: Column(children: [Text(it['emoji'] as String, style: const TextStyle(fontSize: 88)), Text(it['label'] as String, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800))]),
      ),
      const SizedBox(height: 24),
      Row(children: [
        for (final b in bins) Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 6), child: _bin(b))),
      ]),
    ]);
  }

  Widget _bin(Map<String, dynamic> b) => Semantics(
        button: true,
        label: b['label'] as String,
        child: GestureDetector(
          onTap: () => _choose(b['id'] as String),
          child: Container(
            height: 90,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: Palette.blue, borderRadius: BorderRadius.circular(20), boxShadow: const [BoxShadow(color: Palette.blueDark, offset: Offset(0, 5))]),
            child: Text((b['label'] as String).toUpperCase(), style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)),
          ),
        ),
      );
}
