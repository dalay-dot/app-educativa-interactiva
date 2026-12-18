/// Configuración inyectada en compilación: `--dart-define=API_BASE=https://...`
class AppConfig {
  static const apiBase = String.fromEnvironment('API_BASE', defaultValue: 'https://wamunaback.roltov.com/v1');
  static const institution = 'Unidad Educativa Fiscomisional Monseñor Ángel Barbisotti';
  static const appName = 'Wamuna';
}
