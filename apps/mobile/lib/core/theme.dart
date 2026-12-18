import 'package:flutter/material.dart';

/// Paleta Wamuna: azul institucional + amarillo sol, fondo crema cálido. Contraste AA verificado.
class Palette {
  static const blue = Color(0xFF1E4FA3);
  static const blueDark = Color(0xFF153A7A);
  static const sun = Color(0xFFFFC93C);
  static const sunDark = Color(0xFFD9A100);
  static const green = Color(0xFF2BB673);
  static const greenDark = Color(0xFF1C8A55);
  static const coral = Color(0xFFFF6B5E);
  static const coralDark = Color(0xFFD14B3F);
  static const cream = Color(0xFFFFF8EC);
  static const ink = Color(0xFF1F2A44);
  static const mute = Color(0xFF6B7491);
  static const line = Color(0xFFE6DCC8);

  static Color fromHex(String hex) => Color(int.parse('FF${hex.replaceFirst('#', '')}', radix: 16));
  static Color darken(Color c, [double amount = .18]) {
    final h = HSLColor.fromColor(c);
    return h.withLightness((h.lightness - amount).clamp(0, 1)).toColor();
  }
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: Palette.blue, primary: Palette.blue, secondary: Palette.sun, surface: Palette.cream);
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: Palette.cream,
    textTheme: Typography.blackMountainView.apply(bodyColor: Palette.ink, displayColor: Palette.ink).copyWith(
          headlineLarge: const TextStyle(fontSize: 34, fontWeight: FontWeight.w900, height: 1.15, color: Palette.ink),
          headlineMedium: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, height: 1.2, color: Palette.ink),
          titleLarge: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: Palette.ink),
          bodyLarge: const TextStyle(fontSize: 20, height: 1.35, color: Palette.ink),
          bodyMedium: const TextStyle(fontSize: 18, height: 1.35, color: Palette.ink),
        ),
    appBarTheme: const AppBarTheme(backgroundColor: Palette.cream, foregroundColor: Palette.ink, elevation: 0, centerTitle: true, scrolledUnderElevation: 0),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 18),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: const BorderSide(color: Palette.line, width: 2)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: const BorderSide(color: Palette.line, width: 2)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: const BorderSide(color: Palette.blue, width: 3)),
    ),
  );
}
