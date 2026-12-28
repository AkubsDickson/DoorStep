import 'package:flutter_test/flutter_test.dart';
import 'package:doorstep_student/main.dart';

void main() {
  testWidgets('Student shell renders Doorstep tagline and mode switch', (tester) async {
    await tester.pumpWidget(const DoorstepStudentApp());

    expect(find.text('doorstep'), findsOneWidget);
    expect(find.text('Delivered by a student heading your way.'), findsOneWidget);
    expect(find.text('Order Mode'), findsOneWidget);
    expect(find.text('Step Mode'), findsOneWidget);

    await tester.tap(find.text('Step Mode'));
    await tester.pumpAndSettle();

    expect(find.text('Verify Student ID'), findsOneWidget);
  });
}
