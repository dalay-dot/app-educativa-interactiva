import 'package:flutter_test/flutter_test.dart';
import 'package:wamuna/core/voice.dart';
import 'package:wamuna/features/student/repo.dart';

void main() {
  group('pronunciationMatches', () {
    test('acepta la palabra exacta y con acentos distintos', () {
      expect(pronunciationMatches('Avión', 'avion'), isTrue);
      expect(pronunciationMatches('el gato', 'gato'), isTrue);
    });
    test('tolera una letra de diferencia en palabras cortas', () {
      expect(pronunciationMatches('gata', 'gato'), isTrue);
    });
    test('rechaza palabras distintas y silencio', () {
      expect(pronunciationMatches('perro', 'gato'), isFalse);
      expect(pronunciationMatches('', 'gato'), isFalse);
    });
  });

  test('starsFor nunca baja de 1 estrella', () {
    expect(starsFor(0, 5), 1);
    expect(starsFor(4, 5), 2);
    expect(starsFor(5, 5), 3);
  });
}
