import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/config.dart';
import 'core/providers.dart';
import 'core/session.dart';
import 'core/theme.dart';
import 'router.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final local = await openLocalStore();
  final container = ProviderContainer(overrides: [localStoreProvider.overrideWithValue(local)]);
  await container.read(sessionProvider.notifier).restore();
  runApp(UncontrolledProviderScope(container: container, child: const WamunaApp()));
}

class WamunaApp extends ConsumerWidget {
  const WamunaApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => MaterialApp.router(
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        routerConfig: ref.watch(routerProvider),
        locale: const Locale('es', 'EC'),
        builder: (context, child) => MediaQuery(
          // Respeta el tamaño de letra del sistema, con tope para no romper el diseño infantil.
          data: MediaQuery.of(context).copyWith(textScaler: MediaQuery.of(context).textScaler.clamp(minScaleFactor: 1, maxScaleFactor: 1.4)),
          child: child ?? const SizedBox.shrink(),
        ),
      );
}
