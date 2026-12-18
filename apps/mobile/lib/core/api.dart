import 'dart:async';
import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'config.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.status, this.offline = false});
  final String message;
  final int? status;
  final bool offline;
  @override
  String toString() => message;
}

/// Tokens en almacenamiento seguro del sistema (Keystore / Keychain).
class TokenStore {
  TokenStore([FlutterSecureStorage? storage]) : _s = storage ?? const FlutterSecureStorage();
  final FlutterSecureStorage _s;
  String? access;
  String? refresh;

  Future<void> load() async {
    access = await _s.read(key: 'access');
    refresh = await _s.read(key: 'refresh');
  }

  Future<void> save(String a, String r) async {
    access = a;
    refresh = r;
    await _s.write(key: 'access', value: a);
    await _s.write(key: 'refresh', value: r);
  }

  Future<void> clear() async {
    access = null;
    refresh = null;
    await _s.delete(key: 'access');
    await _s.delete(key: 'refresh');
  }
}

class ApiClient {
  ApiClient(this.tokens, {Dio? dio, this.onExpired})
      : _dio = dio ??
            Dio(BaseOptions(
              baseUrl: AppConfig.apiBase,
              connectTimeout: const Duration(seconds: 10),
              receiveTimeout: const Duration(seconds: 20),
              headers: {'Accept': 'application/json'},
            )) {
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (o, h) {
        final t = tokens.access;
        if (t != null && o.extra['auth'] != false) o.headers['Authorization'] = 'Bearer $t';
        h.next(o);
      },
      onError: (e, h) async {
        final retried = e.requestOptions.extra['retried'] == true;
        if (e.response?.statusCode == 401 && e.requestOptions.extra['auth'] != false && !retried && tokens.refresh != null) {
          if (await _refresh()) {
            final o = e.requestOptions..extra['retried'] = true;
            o.headers['Authorization'] = 'Bearer ${tokens.access}';
            try {
              return h.resolve(await _dio.fetch(o));
            } on DioException catch (e2) {
              return h.next(e2);
            }
          }
          onExpired?.call();
        }
        h.next(e);
      },
    ));
  }

  final TokenStore tokens;
  final Dio _dio;
  final void Function()? onExpired;
  Completer<bool>? _refreshing;

  /// Una sola renovación a la vez: peticiones paralelas esperan el mismo resultado.
  Future<bool> _refresh() {
    if (_refreshing != null) return _refreshing!.future;
    final c = _refreshing = Completer<bool>();
    () async {
      try {
        final r = await _dio.post('/auth/refresh', data: {'refreshToken': tokens.refresh}, options: Options(extra: {'auth': false}));
        await tokens.save(r.data['accessToken'] as String, r.data['refreshToken'] as String);
        c.complete(true);
      } catch (_) {
        await tokens.clear();
        c.complete(false);
      } finally {
        _refreshing = null;
      }
    }();
    return c.future;
  }

  Future<dynamic> request(String method, String path, {Object? data, Map<String, dynamic>? query, bool auth = true}) async {
    try {
      final r = await _dio.request(path, data: data, queryParameters: query, options: Options(method: method, extra: {'auth': auth}));
      return r.data;
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  Future<dynamic> get(String p, {Map<String, dynamic>? query}) => request('GET', p, query: query);
  Future<dynamic> post(String p, {Object? data, bool auth = true}) => request('POST', p, data: data, auth: auth);
  Future<dynamic> put(String p, {Object? data}) => request('PUT', p, data: data);
  Future<dynamic> patch(String p, {Object? data}) => request('PATCH', p, data: data);

  ApiException _map(DioException e) {
    final code = e.response?.statusCode;
    if (code == null) {
      return ApiException('Sin conexión. Revisa tu internet e inténtalo de nuevo.', offline: true);
    }
    final body = e.response?.data;
    String? msg;
    if (body is Map && body['message'] != null) {
      final m = body['message'];
      msg = m is List ? m.join('\n') : m.toString();
    } else if (body is String && body.isNotEmpty) {
      try {
        msg = (jsonDecode(body) as Map)['message']?.toString();
      } catch (_) {}
    }
    final friendly = switch (code) {
      401 => msg ?? 'Usuario o contraseña incorrectos',
      403 => 'No tienes permiso para hacer esto',
      409 => msg ?? 'Esta acción no está disponible todavía',
      429 => 'Demasiados intentos. Espera un momento.',
      >= 500 => 'Estamos teniendo un problema. Inténtalo en unos minutos.',
      _ => msg ?? 'Algo salió mal',
    };
    return ApiException(friendly, status: code);
  }
}
