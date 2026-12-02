import 'package:flutter_test/flutter_test.dart';
import 'package:many_hands/main.dart';

void main() {
  test('app points at the GitHub Pages site', () {
    expect(appUrl, startsWith('https://'));
  });
}
