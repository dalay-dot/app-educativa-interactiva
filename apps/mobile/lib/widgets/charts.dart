import 'package:flutter/material.dart';
import '../core/theme.dart';

/// Tarjeta numérica de resumen (emoji, valor y etiqueta).
class MetricTile extends StatelessWidget {
  const MetricTile({super.key, required this.emoji, required this.value, required this.label, this.accent});
  final String emoji;
  final String value;
  final String label;
  final Color? accent;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: Palette.line, width: 2)),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(emoji, style: const TextStyle(fontSize: 24)),
          const SizedBox(height: 4),
          FittedBox(fit: BoxFit.scaleDown, child: Text(value, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: accent ?? Palette.ink))),
          Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, color: Palette.mute, height: 1.15)),
        ]),
      );
}

/// Cuadrícula adaptable de métricas.
class MetricGrid extends StatelessWidget {
  const MetricGrid({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, c) {
        final cols = c.maxWidth > 700 ? 4 : c.maxWidth > 420 ? 3 : 2;
        const gap = 10.0;
        final w = (c.maxWidth - gap * (cols - 1)) / cols;
        return Wrap(spacing: gap, runSpacing: gap, children: [for (final t in children) SizedBox(width: w, child: t)]);
      });
}

/// Barra horizontal con etiqueta y valor; `value` en 0..100 o null (sin datos).
class HBar extends StatelessWidget {
  const HBar({super.key, required this.label, required this.value, required this.color, this.trailing, this.dim = false});
  final String label;
  final num? value;
  final Color color;
  final String? trailing;
  final bool dim;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(label, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800))),
            Text(trailing ?? (value == null ? 'Sin datos' : '$value%'), style: const TextStyle(fontWeight: FontWeight.w800, color: Palette.mute)),
          ]),
          const SizedBox(height: 5),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(value: ((value ?? 0) / 100).clamp(0, 1).toDouble(), minHeight: 11, backgroundColor: Palette.line, color: dim ? color.withValues(alpha: .45) : color),
          ),
        ]),
      );
}

/// Columnas simples para series diarias (sin dependencias de gráficos).
class DailyBars extends StatelessWidget {
  const DailyBars({super.key, required this.data, required this.valueKey, this.color = Palette.blue, this.height = 120});
  final List<Map<String, dynamic>> data;
  final String valueKey;
  final Color color;
  final double height;

  @override
  Widget build(BuildContext context) {
    if (data.isEmpty) return const Text('Aún no hay actividad.', style: TextStyle(color: Palette.mute));
    final maxV = data.fold<num>(1, (m, e) => (e[valueKey] as num) > m ? e[valueKey] as num : m);
    return SizedBox(
      height: height + 34,
      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        for (final e in data)
          Expanded(
            child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
              Text('${e[valueKey]}', style: const TextStyle(fontSize: 10, color: Palette.mute)),
              const SizedBox(height: 3),
              Container(height: 4 + (height - 14) * ((e[valueKey] as num) / maxV), margin: const EdgeInsets.symmetric(horizontal: 2), decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(6))),
              const SizedBox(height: 4),
              Text((e['day'] as String).substring(8), style: const TextStyle(fontSize: 10)),
            ]),
          ),
      ]),
    );
  }
}

/// Etiqueta de alerta (p. ej. estudiante inactivo).
class RiskChip extends StatelessWidget {
  const RiskChip(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: const Color(0xFFFFE3DF), borderRadius: BorderRadius.circular(10)),
        child: Text(text, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Palette.coralDark)),
      );
}
