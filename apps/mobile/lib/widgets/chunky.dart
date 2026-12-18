import 'package:flutter/material.dart';
import '../core/theme.dart';

/// Botón táctil "de bloque": cara de color con base más oscura que se hunde al presionar.
class ChunkyButton extends StatefulWidget {
  const ChunkyButton({super.key, required this.label, required this.onPressed, this.color = Palette.green, this.icon, this.height = 60, this.expand = true});
  final String label;
  final VoidCallback? onPressed;
  final Color color;
  final IconData? icon;
  final double height;
  final bool expand;

  @override
  State<ChunkyButton> createState() => _ChunkyButtonState();
}

class _ChunkyButtonState extends State<ChunkyButton> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onPressed != null;
    final face = enabled ? widget.color : const Color(0xFFD5D0C4);
    final base = enabled ? Palette.darken(widget.color) : const Color(0xFFB9B3A3);
    const depth = 6.0;
    final light = ThemeData.estimateBrightnessForColor(face) == Brightness.light;
    return Semantics(
      button: true,
      enabled: enabled,
      label: widget.label,
      child: GestureDetector(
        onTapDown: enabled ? (_) => setState(() => _down = true) : null,
        onTapCancel: () => setState(() => _down = false),
        onTapUp: enabled
            ? (_) {
                setState(() => _down = false);
                widget.onPressed!();
              }
            : null,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 80),
          height: widget.height + depth,
          width: widget.expand ? double.infinity : null,
          padding: EdgeInsets.only(top: _down ? depth : 0),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            decoration: BoxDecoration(color: face, borderRadius: BorderRadius.circular(20), boxShadow: _down ? null : [BoxShadow(color: base, offset: const Offset(0, depth))]),
            child: Row(
              mainAxisSize: widget.expand ? MainAxisSize.max : MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (widget.icon != null) ...[Icon(widget.icon, color: light ? Palette.ink : Colors.white, size: 28), const SizedBox(width: 10)],
                Flexible(child: Text(widget.label.toUpperCase(), textAlign: TextAlign.center, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, letterSpacing: .8, color: light ? Palette.ink : Colors.white))),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class StarRow extends StatelessWidget {
  const StarRow({super.key, required this.count, this.size = 28, this.max = 3});
  final int count;
  final double size;
  final int max;
  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: List.generate(max, (i) => Icon(Icons.star_rounded, size: size, color: i < count ? Palette.sun : Palette.line)),
      );
}

class StatPill extends StatelessWidget {
  const StatPill({super.key, required this.emoji, required this.value, required this.label});
  final String emoji;
  final String value;
  final String label;
  @override
  Widget build(BuildContext context) => Semantics(
        label: '$label: $value',
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: Palette.line, width: 2)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Text(emoji, style: const TextStyle(fontSize: 22)),
            const SizedBox(width: 6),
            Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
          ]),
        ),
      );
}
