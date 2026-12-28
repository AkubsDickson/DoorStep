import 'package:flutter/material.dart';

const String kAppEnv = String.fromEnvironment('APP_ENV', defaultValue: 'local');

class DoorstepTheme {
  static const Color stepIndigo = Color(0xFF3426B8);
  static const Color sunriseAmber = Color(0xFFFFB020);
  static const Color routeTeal = Color(0xFF0E8A67);
  static const Color ink = Color(0xFF171A2B);
  static const Color paper = Color(0xFFFFF8EC);
  static const Color mutedGrey = Color(0xFF667085);
}

void main() {
  runApp(const DoorstepStudentApp());
}

class DoorstepStudentApp extends StatelessWidget {
  const DoorstepStudentApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Doorstep',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: DoorstepTheme.stepIndigo,
          surface: DoorstepTheme.paper,
        ),
        scaffoldBackgroundColor: DoorstepTheme.paper,
      ),
      home: const StudentShellHome(),
    );
  }
}

class StudentShellHome extends StatefulWidget {
  const StudentShellHome({super.key});

  @override
  State<StudentShellHome> createState() => _StudentShellHomeState();
}

class _StudentShellHomeState extends State<StudentShellHome> {
  int _selectedModeIndex = 0; // 0 = Order mode, 1 = Step mode

  @override
  Widget build(BuildContext context) {
    final isStepMode = _selectedModeIndex == 1;
    final placeholders = isStepMode
        ? const [
            ('Verify Student ID', 'Phase 1 — Student ID, selfie & MoMo check'),
            ('Go Online & Set Route', 'Phase 4 — Walk/cycle 07:00–23:00'),
            ('Earnings & Payouts', 'Phase 5 — Keep 95% of delivery fee'),
          ]
        : const [
            ('Active Delivery & OTP', 'Phase 2/4 — Track & confirm at hall entrance'),
            ('Pilot Zones & Vendors', 'Phase 1/2 — Pent, Evandy, Bani, TF, Night Market'),
            ('Profile & Meeting Point', 'Phase 1 — Public entrance default'),
          ];

    return Scaffold(
      appBar: AppBar(
        backgroundColor: DoorstepTheme.stepIndigo,
        foregroundColor: Colors.white,
        title: const Text('doorstep'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Chip(
              label: Text(
                'Phase 0 • $kAppEnv',
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
              ),
              backgroundColor: DoorstepTheme.sunriseAmber,
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              color: Colors.white,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    Text(
                      'Delivered by a student heading your way.',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: DoorstepTheme.ink,
                      ),
                    ),
                    SizedBox(height: 8),
                    Text(
                      'Phase 0 Student Shell — Order mode & Step mode navigation placeholders. No real student data or live jobs yet.',
                      style: TextStyle(color: DoorstepTheme.mutedGrey, fontSize: 15),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            ...placeholders.map(
              (item) => Card(
                color: Colors.white,
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  minVerticalPadding: 14,
                  leading: Icon(
                    isStepMode ? Icons.directions_walk : Icons.shopping_bag_outlined,
                    color: DoorstepTheme.stepIndigo,
                  ),
                  title: Text(item.$1, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text(item.$2),
                  trailing: const Chip(label: Text('Phase 0 Shell')),
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedModeIndex,
        onDestinationSelected: (index) => setState(() => _selectedModeIndex = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.local_mall_outlined),
            selectedIcon: Icon(Icons.local_mall),
            label: 'Order Mode',
          ),
          NavigationDestination(
            icon: Icon(Icons.directions_walk_outlined),
            selectedIcon: Icon(Icons.directions_walk),
            label: 'Step Mode',
          ),
        ],
      ),
    );
  }
}
