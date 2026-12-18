import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/session.dart';
import 'admin_courses.dart';
import 'admin_overview.dart';
import 'admin_settings.dart';
import 'admin_users.dart';

class AdminHome extends ConsumerStatefulWidget {
  const AdminHome({super.key});
  @override
  ConsumerState<AdminHome> createState() => _AdminHomeState();
}

class _AdminHomeState extends ConsumerState<AdminHome> {
  int tab = 0;

  @override
  Widget build(BuildContext context) {
    const pages = [AdminOverview(), AdminCourses(), AdminUsers(), AdminSettings()];
    return Scaffold(
      appBar: AppBar(
        title: const Text('Administración', style: TextStyle(fontWeight: FontWeight.w900)),
        actions: [IconButton(tooltip: 'Cerrar sesión', icon: const Icon(Icons.logout_rounded), onPressed: () => ref.read(sessionProvider.notifier).logout())],
      ),
      body: pages[tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (i) => setState(() => tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.insights_rounded), label: 'Resumen'),
          NavigationDestination(icon: Icon(Icons.meeting_room_rounded), label: 'Cursos'),
          NavigationDestination(icon: Icon(Icons.people_alt_rounded), label: 'Usuarios'),
          NavigationDestination(icon: Icon(Icons.tune_rounded), label: 'Ajustes'),
        ],
      ),
    );
  }
}
