import 'package:flutter_test/flutter_test.dart';
import 'package:doorstep_vendor/main.dart';

void main() {
  testWidgets('Vendor shell renders Doorstep tagline and placeholders', (tester) async {
    await tester.pumpWidget(const DoorstepVendorApp());

    expect(find.text('doorstep vendor'), findsOneWidget);
    expect(find.text('Delivered by a student heading your way.'), findsOneWidget);
    expect(find.text('Post Delivery Job (<30s)'), findsOneWidget);
  });
}
