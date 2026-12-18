import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'api.dart';
import 'providers.dart';

enum Role { admin, teacher, guardian, student }

Role roleOf(String v) => switch (v) { 'ADMIN' => Role.admin, 'TEACHER' => Role.teacher, 'GUARDIAN' => Role.guardian, _ => Role.student };

class SessionUser {
  SessionUser({required this.id, required this.role, required this.displayName, required this.avatar, required this.mustChangePassword});
  final String id;
  final Role role;
  final String displayName;
  final String avatar;
  final bool mustChangePassword;

  factory SessionUser.fromJson(Map<String, dynamic> j) => SessionUser(
        id: j['id'] as String,
        role: roleOf(j['role'] as String),
        displayName: j['displayName'] as String,
        avatar: (j['avatar'] as String?) ?? 'sol',
        mustChangePassword: (j['mustChangePassword'] as bool?) ?? false,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'role': switch (role) { Role.admin => 'ADMIN', Role.teacher => 'TEACHER', Role.guardian => 'GUARDIAN', Role.student => 'STUDENT' },
        'displayName': displayName,
        'avatar': avatar,
        'mustChangePassword': mustChangePassword,
      };
}

sealed class SessionState {
  const SessionState();
}

class SessionLoading extends SessionState {
  const SessionLoading();
}

class SessionAnonymous extends SessionState {
  const SessionAnonymous();
}

class SessionActive extends SessionState {
  const SessionActive(this.user);
  final SessionUser user;
}

class SessionController extends Notifier<SessionState> {
  @override
  SessionState build() => const SessionLoading();

  Future<void> restore() async {
    final tokens = ref.read(tokenStoreProvider);
    await tokens.load();
    final cached = ref.read(localStoreProvider).readJson('session.user');
    if (tokens.refresh == null || cached is! Map<String, dynamic>) {
      state = const SessionAnonymous();
      return;
    }
    state = SessionActive(SessionUser.fromJson(cached));
  }

  Future<void> login(String username, String password) async {
    final api = ref.read(apiProvider);
    final r = await api.post('/auth/login', data: {'username': username.trim().toLowerCase(), 'password': password}, auth: false) as Map<String, dynamic>;
    await ref.read(tokenStoreProvider).save(r['accessToken'] as String, r['refreshToken'] as String);
    await ref.read(localStoreProvider).writeJson('session.user', r['user'] as Map<String, dynamic>);
    state = SessionActive(SessionUser.fromJson(r['user'] as Map<String, dynamic>));
  }

  Future<void> changePassword(String current, String next) async {
    await ref.read(apiProvider).post('/auth/change-password', data: {'current': current, 'next': next});
    final s = state;
    if (s is SessionActive) {
      // El servidor revoca las sesiones al cambiar la contraseña: se vuelve a entrar.
      await logout(remote: false);
    }
  }

  Future<void> logout({bool remote = true}) async {
    final tokens = ref.read(tokenStoreProvider);
    final refresh = tokens.refresh;
    if (remote && refresh != null) {
      try {
        await ref.read(apiProvider).post('/auth/logout', data: {'refreshToken': refresh}, auth: false);
      } on ApiException {
        // Cerrar sesión local siempre debe funcionar, aunque no haya internet.
      }
    }
    await tokens.clear();
    await ref.read(localStoreProvider).remove('session.user');
    state = const SessionAnonymous();
  }

  void expire() {
    ref.read(localStoreProvider).remove('session.user');
    state = const SessionAnonymous();
  }
}

final sessionProvider = NotifierProvider<SessionController, SessionState>(SessionController.new);
