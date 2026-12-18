import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/theme.dart';
import 'chunky.dart';

/// Pantalla de error amistosa con reintento: la app nunca muestra pantallas en blanco.
class FriendlyError extends StatelessWidget {
  const FriendlyError({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) {
    final offline = error is ApiException && (error as ApiException).offline;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(offline ? '📡' : '🙈', style: const TextStyle(fontSize: 64)),
          const SizedBox(height: 12),
          Text(error is ApiException ? (error as ApiException).message : 'Algo salió mal. Inténtalo otra vez.', textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 20),
          ChunkyButton(label: 'Reintentar', expand: false, onPressed: onRetry),
        ]),
      ),
    );
  }
}

/// Reto matemático sencillo para que un niño no entre a zonas de adultos por accidente.
Future<bool> parentalGate(BuildContext context) async {
  final a = 3 + DateTime.now().millisecond % 6;
  final b = 4 + DateTime.now().microsecond % 5;
  final c = TextEditingController();
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('Solo para adultos'),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        Text('¿Cuánto es $a + $b?', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 12),
        TextField(controller: c, keyboardType: TextInputType.number, autofocus: true, decoration: const InputDecoration(hintText: 'Respuesta')),
      ]),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancelar')),
        TextButton(onPressed: () => Navigator.pop(ctx, int.tryParse(c.text.trim()) == a + b), child: const Text('Entrar')),
      ],
    ),
  );
  return ok ?? false;
}

class Section extends StatelessWidget {
  const Section(this.title, {super.key, required this.child});
  final String title;
  final Widget child;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 22),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: Palette.ink)),
          const SizedBox(height: 10),
          child,
        ]),
      );
}
