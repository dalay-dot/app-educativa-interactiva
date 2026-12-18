import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../../../core/theme.dart';
import 'common.dart';

class TraceActivity extends StatefulWidget {
  const TraceActivity({super.key, required this.config, required this.onChanged, required this.onSpeak});
  final Map<String, dynamic> config;
  final ResultChanged onChanged;
  final void Function(String text, {String? lang}) onSpeak;
  @override
  State<TraceActivity> createState() => _TraceActivityState();
}

class _TraceActivityState extends State<TraceActivity> {
  final List<List<Offset>> strokes = [];
  double length = 0;
  bool done = false;

  void _add(Offset p) {
    final cur = strokes.last;
    if (cur.isNotEmpty) length += (p - cur.last).distance;
    cur.add(p);
    setState(() {});
    if (!done && length > 340) {
      done = true;
      widget.onChanged(const ActivityResult(correct: true));
    }
  }

  @override
  Widget build(BuildContext context) {
    final prompt = widget.config['prompt'] as String;
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(children: [
        PromptHeader(prompt: prompt, onSpeak: () => widget.onSpeak(prompt)),
        Expanded(
          child: Container(
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), border: Border.all(color: Palette.line, width: 2)),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(22),
              child: GestureDetector(
                onPanStart: (d) {
                  strokes.add([]);
                  _add(d.localPosition);
                },
                onPanUpdate: (d) => _add(d.localPosition),
                child: CustomPaint(painter: _TracePainter(widget.config['glyph'] as String, strokes), size: Size.infinite),
              ),
            ),
          ),
        ),
        const SizedBox(height: 10),
        TextButton.icon(
          onPressed: () => setState(() {
            strokes.clear();
            length = 0;
          }),
          icon: const Icon(Icons.refresh_rounded),
          label: const Text('Borrar y empezar de nuevo', style: TextStyle(fontSize: 16)),
        ),
      ]),
    );
  }
}

class _TracePainter extends CustomPainter {
  _TracePainter(this.glyph, this.strokes);
  final String glyph;
  final List<List<Offset>> strokes;

  @override
  void paint(Canvas canvas, Size size) {
    final tp = TextPainter(
      text: TextSpan(text: glyph, style: TextStyle(fontSize: size.shortestSide * .85, fontWeight: FontWeight.w900, color: const Color(0xFFE6EEFB))),
      textDirection: ui.TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset((size.width - tp.width) / 2, (size.height - tp.height) / 2));
    final paint = Paint()
      ..color = Palette.coral
      ..strokeWidth = 16
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    for (final s in strokes) {
      if (s.length == 1) {
        canvas.drawCircle(s.first, 8, Paint()..color = Palette.coral);
      } else {
        canvas.drawPoints(ui.PointMode.polygon, s, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _TracePainter old) => true;
}
