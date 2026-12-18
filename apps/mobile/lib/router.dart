import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'core/session.dart';
import 'features/admin/admin_home.dart';
import 'features/auth/change_password_page.dart';
import 'features/auth/login_page.dart';
import 'features/guardian/guardian_home.dart';
import 'features/student/home_page.dart';
import 'features/teacher/teacher_home.dart';

String _home(Role r) => switch (r) { Role.student => '/student', Role.guardian => '/guardian', Role.admin => '/admin', Role.teacher => '/teacher' };

/// Redirección centralizada: la ruta depende de la sesión y del rol, nunca de la pantalla.
final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<int>(0);
  ref.listen(sessionProvider, (_, __) => refresh.value++);
  ref.onDispose(refresh.dispose);

  String? guard(BuildContext _, GoRouterState state) {
    final s = ref.read(sessionProvider);
    final loc = state.matchedLocation;
    return switch (s) {
      SessionLoading() => loc == '/splash' ? null : '/splash',
      SessionAnonymous() => loc == '/login' ? null : '/login',
      SessionActive(:final user) => user.mustChangePassword
          ? (loc == '/change-password' ? null : '/change-password')
          : (loc == _home(user.role) ? null : _home(user.role)),
    };
  }

  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: refresh,
    redirect: guard,
    routes: [
      GoRoute(path: '/splash', builder: (_, __) => const Scaffold(body: Center(child: Text('🌞', style: TextStyle(fontSize: 80))))),
      GoRoute(path: '/login', builder: (_, __) => const LoginPage()),
      GoRoute(path: '/change-password', builder: (_, __) => const ChangePasswordPage()),
      GoRoute(path: '/student', builder: (_, __) => const StudentHome()),
      GoRoute(path: '/guardian', builder: (_, __) => const GuardianHome()),
      GoRoute(path: '/admin', builder: (_, __) => const AdminHome()),
      GoRoute(path: '/teacher', builder: (_, __) => const TeacherHome()),
    ],
  );
});
