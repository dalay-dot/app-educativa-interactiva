import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api.dart';
import '../../core/config.dart';
import '../../core/session.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';

class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key});
  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends ConsumerState<LoginPage> {
  final user = TextEditingController();
  final pass = TextEditingController();
  bool busy = false;
  bool show = false;
  String? error;

  Future<void> _submit() async {
    if (user.text.trim().length < 2 || pass.text.length < 4) {
      setState(() => error = 'Escribe tu usuario y tu contraseña');
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).login(user.text, pass.text);
    } on ApiException catch (e) {
      if (mounted) setState(() => error = e.message);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: AutofillGroup(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Text('🌞', textAlign: TextAlign.center, style: TextStyle(fontSize: 72)),
                  Text(AppConfig.appName, textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineLarge?.copyWith(color: Palette.blue, fontSize: 44)),
                  const SizedBox(height: 6),
                  const Text(AppConfig.institution, textAlign: TextAlign.center, style: TextStyle(fontSize: 15, color: Palette.mute, height: 1.3)),
                  const SizedBox(height: 32),
                  TextField(
                    controller: user,
                    autofillHints: const [AutofillHints.username],
                    textInputAction: TextInputAction.next,
                    autocorrect: false,
                    enableSuggestions: false,
                    style: const TextStyle(fontSize: 20),
                    decoration: const InputDecoration(labelText: 'Mi usuario', prefixIcon: Icon(Icons.person_rounded)),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: pass,
                    obscureText: !show,
                    autofillHints: const [AutofillHints.password],
                    onSubmitted: (_) => _submit(),
                    style: const TextStyle(fontSize: 20),
                    decoration: InputDecoration(
                      labelText: 'Mi contraseña',
                      prefixIcon: const Icon(Icons.lock_rounded),
                      suffixIcon: IconButton(tooltip: show ? 'Ocultar' : 'Mostrar', icon: Icon(show ? Icons.visibility_off_rounded : Icons.visibility_rounded), onPressed: () => setState(() => show = !show)),
                    ),
                  ),
                  if (error != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(color: const Color(0xFFFFE3DF), borderRadius: BorderRadius.circular(14)),
                        child: Text(error!, style: const TextStyle(fontSize: 16, color: Palette.coralDark, fontWeight: FontWeight.w700)),
                      ),
                    ),
                  const SizedBox(height: 24),
                  ChunkyButton(label: busy ? 'Entrando…' : 'Entrar', onPressed: busy ? null : _submit),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
