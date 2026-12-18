import 'package:flutter/material.dart';
import '../../../core/theme.dart';
import 'common.dart';

class MatchActivity extends StatefulWidget {
  const MatchActivity({super.key, required this.config, required this.onChanged, required this.onSpeak});
  final Map<String, dynamic> config;
  final ResultChanged onChanged;
  final void Function(String text, {String? lang}) onSpeak;
  @override
  State<MatchActivity> createState() => _MatchActivityState();
}

class _MatchActivityState extends State<MatchActivity> {
  late final List<Map<String, dynamic>> pairs = (widget.config['pairs'] as List).cast<Map<String, dynamic>>();
  late final List<Map<String, dynamic>> rightOrder = pairs.toList()..sort((a, b) => (a['id'] as String).hashCode.compareTo((b['id'] as String).hashCode));
  final Set<String> matched = {};
  String? left;
  String? wrongFlash;
  int mistakes = 0;

  void _tapLeft(String id) {
    if (matched.contains(id)) return;
    setState(() => left = id);
    final p = pairs.firstWhere((x) => x['id'] == id);
    widget.onSpeak(((p['right'] as Map)['label'] ?? '') as String, lang: widget.config['lang'] as String?);
  }

  void _tapRight(String id) {
    if (left == null || matched.contains(id)) return;
    if (left == id) {
      setState(() {
        matched.add(id);
        left = null;
      });
      if (matched.length == pairs.length) widget.onChanged(ActivityResult(correct: mistakes == 0, correction: 'Une cada dibujo con su palabra'));
    } else {
      mistakes++;
      setState(() => wrongFlash = id);
      Future.delayed(const Duration(milliseconds: 450), () {
        if (mounted) setState(() => wrongFlash = null);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final prompt = widget.config['prompt'] as String;
    return ListView(padding: const EdgeInsets.all(20), children: [
      PromptHeader(prompt: prompt, onSpeak: () => widget.onSpeak(prompt)),
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(child: Column(children: [for (final p in pairs) _cell(p['id'] as String, (p['left'] as Map).cast<String, dynamic>(), isLeft: true)])),
        const SizedBox(width: 14),
        Expanded(child: Column(children: [for (final p in rightOrder) _cell(p['id'] as String, (p['right'] as Map).cast<String, dynamic>(), isLeft: false)])),
      ]),
    ]);
  }

  Widget _cell(String id, Map<String, dynamic> side, {required bool isLeft}) {
    final done = matched.contains(id);
    final selected = isLeft && left == id;
    final wrong = !isLeft && wrongFlash == id;
    final color = done ? Palette.green : wrong ? Palette.coral : selected ? Palette.blue : Palette.line;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: GestureDetector(
        onTap: () => isLeft ? _tapLeft(id) : _tapRight(id),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          height: 84,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: done ? const Color(0xFFDDF5E9) : Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: color, width: selected || done || wrong ? 3 : 2),
          ),
          child: side['emoji'] != null
              ? Text(side['emoji'] as String, style: const TextStyle(fontSize: 44))
              : Padding(padding: const EdgeInsets.all(6), child: FittedBox(child: Text(side['label'] as String, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)))),
        ),
      ),
    );
  }
}
