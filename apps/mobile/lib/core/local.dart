import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

/// Caché JSON simple y cola de intentos pendientes (trabajo sin conexión).
class LocalStore {
  LocalStore(this._p);
  final SharedPreferences _p;

  dynamic readJson(String key) {
    final s = _p.getString(key);
    if (s == null) return null;
    try {
      return jsonDecode(s);
    } catch (_) {
      return null;
    }
  }

  Future<void> writeJson(String key, Object value) => _p.setString(key, jsonEncode(value));
  Future<void> remove(String key) => _p.remove(key);

  List<Map<String, dynamic>> pending(String userId) {
    final v = readJson('queue:$userId');
    return v is List ? v.cast<Map<String, dynamic>>() : <Map<String, dynamic>>[];
  }

  Future<void> setPending(String userId, List<Map<String, dynamic>> items) =>
      items.isEmpty ? remove('queue:$userId') : writeJson('queue:$userId', items);
}
