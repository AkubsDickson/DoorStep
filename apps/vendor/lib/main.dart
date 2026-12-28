import 'package:flutter/material.dart';

const String kAppEnv = String.fromEnvironment('APP_ENV', defaultValue: 'local');

class DoorstepVendorTheme {
  static const Color stepIndigo = Color(0xFF3426B8);
  static const Color sunriseAmber = Color(0xFFFFB020);
  static const Color ink = Color(0xFF171A2B);
  static const Color paper = Color(0xFFFFF8EC);
  static const Color mutedGrey = Color(0xFF667085);
}

void main() {
  runApp(const DoorstepVendorApp());
}

class DoorstepVendorApp extends StatelessWidget {
  const DoorstepVendorApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Doorstep Vendor',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: DoorstepVendorTheme.stepIndigo,
          surface: DoorstepVendorTheme.paper,
        ),
        scaffoldBackgroundColor: DoorstepVendorTheme.paper,
      ),
      home: const VendorShellHome(),
    );
  }
}

class VendorShellHome extends StatelessWidget {
  const VendorShellHome({super.key});

  @override
  Widget build(BuildContext context) {
    const placeholders = [
      ('Post Delivery Job (<30s)', 'Phase 2 — Send recipient MoMo link'),
      ('Job Board', 'Phase 2/4 — Awaiting payment, Stepper arriving, Picked up'),
      ('Vendor Profile & Staff', 'Phase 1 — Onboarding & sealed-package rules'),
    ];

    return Scaffold(
      appBar: AppBar(
        backgroundColor: DoorstepVendorTheme.stepIndigo,
        foregroundColor: Colors.white,
        title: const Text('doorstep vendor'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Chip(
              label: Text(
                'Phase 0 • $kAppEnv',
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
              ),
              backgroundColor: DoorstepVendorTheme.sunriseAmber,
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
                        color: DoorstepVendorTheme.ink,
                      ),
                    ),
                    SizedBox(height: 8),
                    Text(
                      'Phase 0 Vendor Shell — Counter job posting and tracking placeholders. Product payment stays direct to vendor in the pilot.',
                      style: TextStyle(color: DoorstepVendorTheme.mutedGrey, fontSize: 15),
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
                  leading: const Icon(Icons.storefront, color: DoorstepVendorTheme.stepIndigo),
                  title: Text(item.$1, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text(item.$2),
                  trailing: const Chip(label: Text('Phase 0 Shell')),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
