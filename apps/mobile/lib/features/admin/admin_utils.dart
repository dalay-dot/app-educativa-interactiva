import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/api.dart';

void snack(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Muestra una contraseña generada una sola vez, con botón para copiarla.
Future<void> showPassword(BuildContext context, String title, String password) => showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(title),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          SelectableText(password, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w900, letterSpacing: 2)),
          const SizedBox(height: 10),
          const Text('Entrégala a la persona; no se volverá a mostrar.'),
        ]),
        actions: [
          TextButton(onPressed: () => Clipboard.setData(ClipboardData(text: password)), child: const Text('Copiar')),
          TextButton(onPressed: () => Navigator.pop(c), child: const Text('Listo')),
        ],
      ),
    );

/// Ejecuta una llamada y muestra el mensaje de error de la API si falla. Devuelve true si tuvo éxito.
Future<bool> guarded(BuildContext context, Future<void> Function() action) async {
  try {
    await action();
    return true;
  } on ApiException catch (e) {
    if (context.mounted) snack(context, e.message);
    return false;
  }
}
