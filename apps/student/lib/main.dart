import 'package:flutter/material.dart';

const String kAppEnv = String.fromEnvironment('APP_ENV', defaultValue: 'local');

class DoorstepTheme {
  static const Color stepIndigo = Color(0xFF3426B8);
  static const Color sunriseAmber = Color(0xFFFFB020);
  static const Color routeTeal = Color(0xFF0E8A67);
  static const Color ink = Color(0xFF171A2B);
  static const Color paper = Color(0xFFFFF8EC);
  static const Color alertRed = Color(0xFFD92D20);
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
  bool _isOnline = false;
  String _transportMode = 'walking';

  @override
  Widget build(BuildContext context) {
    final isStepMode = _selectedModeIndex == 1;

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
                'Phase 4 • $kAppEnv',
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
              ),
              backgroundColor: DoorstepTheme.sunriseAmber,
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: isStepMode ? _buildStepMode() : _buildOrderMode(),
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

  Widget _buildOrderMode() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: const [
        Card(
          color: Colors.white,
          child: Padding(
            padding: EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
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
                  'Order from campus vendors by call or WhatsApp, prepay delivery by MoMo (from GH₵3 + GH₵1 service), and confirm receipt at your hall entrance with your 4-digit OTP.',
                  style: TextStyle(color: DoorstepTheme.mutedGrey, fontSize: 15),
                ),
              ],
            ),
          ),
        ),
        SizedBox(height: 12),
        Card(
          color: Colors.white,
          child: ListTile(
            leading: Icon(Icons.verified_user, color: DoorstepTheme.routeTeal),
            title: Text('Public Meeting Point Only'),
            subtitle: Text('Hall entrance, porters’ lodge, or hostel reception — never inside a room.'),
          ),
        ),
      ],
    );
  }

  Widget _buildStepMode() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: Colors.white,
          child: SwitchListTile(
            title: Text(
              _isOnline ? 'Online for Matching (07:00–23:00)' : 'Offline — Location Sharing Stopped',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: const Text(
              'Location is shared only while online for matching or on an active delivery.',
            ),
            activeThumbColor: DoorstepTheme.routeTeal,
            value: _isOnline,
            onChanged: (val) => setState(() => _isOnline = val),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          color: Colors.white,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Transport & Route Setter', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                const SizedBox(height: 8),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'walking', label: Text('Walking')),
                    ButtonSegment(value: 'bicycle', label: Text('Bicycle')),
                  ],
                  selected: {_transportMode},
                  onSelectionChanged: (s) => setState(() => _transportMode = s.first),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Route matching connects you to sealed packages along your walk (e.g. Pent Block B → Bani).',
                  style: TextStyle(color: DoorstepTheme.mutedGrey),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          color: Colors.white,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: DoorstepTheme.sunriseAmber,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Text(
                    'Offer Preview: You earn GH₵5.70 (95% of GH₵6.00)',
                    style: TextStyle(fontWeight: FontWeight.w800, color: DoorstepTheme.ink),
                  ),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Pent Block B → Bani Hostel • 950m • ~16 min\nSealed food (Small ≤2kg) • Meet at Bani entrance',
                  style: TextStyle(fontSize: 15, color: DoorstepTheme.ink),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Safety rules: Never enter a room. Never open a sealed package. Never collect item cash.',
                  style: TextStyle(color: DoorstepTheme.alertRed, fontWeight: FontWeight.w600, fontSize: 13),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
