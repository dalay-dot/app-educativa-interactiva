import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';
import 'local.dart';
import 'session.dart';
import 'voice.dart';

final tokenStoreProvider = Provider<TokenStore>((_) => TokenStore());
final localStoreProvider = Provider<LocalStore>((_) => throw UnimplementedError('Se inicializa en main()'));
final voiceProvider = Provider<VoiceService>((_) => VoiceService());
final listenProvider = Provider<ListenService>((_) => ListenService());

final apiProvider = Provider<ApiClient>((ref) {
  return ApiClient(ref.read(tokenStoreProvider), onExpired: () => ref.read(sessionProvider.notifier).expire());
});

Future<LocalStore> openLocalStore() async => LocalStore(await SharedPreferences.getInstance());
