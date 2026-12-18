import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/session.dart';
import '../../widgets/chunky.dart';

class ChangePasswordPage extends ConsumerStatefulWidget {
  const ChangePasswordPage({super.key});
  @override
  ConsumerState<ChangePasswordPage> createState() => _ChangePasswordPageState();
}

class _ChangePasswordPageState extends ConsumerState<ChangePasswordPage> {
  final current = TextEditingController();
  final next = TextEditingController();
  final confirm = TextEditingController();
  String? error;
  bool busy = false;

  Future<void> _save() async {
    if (next.text.length < 8) return setState(() => error = 'La nueva contraseña debe tener al menos 8 caracteres');
    if (next.text != confirm.text) return setState(() => error = 'Las contraseñas no coinciden');
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).changePassword(current.text, next.text);
    } on ApiException catch (e) {
      if (mounted) setState(() => error = e.message);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Crea tu contraseña'), automaticallyImplyLeading: false),
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(24), children: [
            const Text('Por seguridad, cambia la contraseña temporal antes de continuar. Luego volverás a entrar con la nueva.', style: TextStyle(fontSize: 17, height: 1.35)),
            const SizedBox(height: 20),
            TextField(controller: current, obscureText: true, decoration: const InputDecoration(labelText: 'Contraseña temporal')),
            const SizedBox(height: 14),
            TextField(controller: next, obscureText: true, decoration: const InputDecoration(labelText: 'Nueva contraseña (mínimo 8)')),
            const SizedBox(height: 14),
            TextField(controller: confirm, obscureText: true, decoration: const InputDecoration(labelText: 'Repite la nueva contraseña')),
            if (error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error!, style: const TextStyle(color: Colors.red, fontSize: 16))),
            const SizedBox(height: 24),
            ChunkyButton(label: 'Guardar contraseña', onPressed: busy ? null : _save),
          ]),
        ),
      );
}
