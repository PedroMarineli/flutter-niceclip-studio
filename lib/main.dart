import 'package:flutter/material.dart';
import 'package:media_kit/media_kit.dart';
import 'package:provider/provider.dart';

import 'screens/dashboard_view.dart';
import 'screens/nle_editor_view.dart';
import 'services/studio_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  MediaKit.ensureInitialized();

  runApp(
    ChangeNotifierProvider(
      create: (_) => StudioController()..initialize(),
      child: const NiceClipStudioApp(),
    ),
  );
}

class NiceClipStudioApp extends StatefulWidget {
  const NiceClipStudioApp({super.key});

  @override
  State<NiceClipStudioApp> createState() => _NiceClipStudioAppState();
}

class _NiceClipStudioAppState extends State<NiceClipStudioApp> {
  int _selectedIndex = 0;

  @override
  Widget build(BuildContext context) {
    final ctrl = context.watch<StudioController>();

    return MaterialApp(
      title: 'NiceClip Studio v4.0',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF0A0C12),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF7C4DFF),
          secondary: Color(0xFF00E5FF),
        ),
      ),
      home: Scaffold(
        appBar: AppBar(
          backgroundColor: const Color(0xFF10131D),
          title: Row(
            children: [
              const Icon(Icons.auto_awesome, color: Color(0xFF00E5FF)),
              const SizedBox(width: 10),
              const Text(
                'NiceClip Studio v4.0',
                style: TextStyle(fontWeight: FontWeight.w900),
              ),
              const SizedBox(width: 28),
              ChoiceChip(
                label: const Text('Dashboard & Lives'),
                selected: _selectedIndex == 0,
                onSelected: (_) => setState(() => _selectedIndex = 0),
              ),
              const SizedBox(width: 10),
              ChoiceChip(
                label: const Text('Editor NLE 9:16 (1080x1920)'),
                selected: _selectedIndex == 1,
                onSelected: (_) => setState(() => _selectedIndex = 1),
              ),
            ],
          ),
          actions: [
            Padding(
              padding: const EdgeInsets.only(right: 16),
              child: Center(
                child: Text(
                  'Exports: ${ctrl.exports.length} MP4s',
                  style: const TextStyle(color: Colors.white70, fontSize: 13),
                ),
              ),
            ),
          ],
        ),
        body: _selectedIndex == 0
            ? DashboardView(
                onOpenEditor: () => setState(() => _selectedIndex = 1),
              )
            : const NLEEditorView(),
      ),
    );
  }
}

