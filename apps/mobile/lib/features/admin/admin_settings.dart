import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/data.dart';
import '../../core/labels.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/chunky.dart';
import '../../widgets/states.dart';
import 'admin_utils.dart';

/// Ajustes institucionales, años lectivos y promoción de fin de año.
class AdminSettings extends ConsumerWidget {
  const AdminSettings({super.key});

  Future<void> _newYear(BuildContext context, WidgetRef ref) async {
    final now = DateTime.now().year;
    final name = TextEditingController(text: '$now-${now + 1}');
    final start = TextEditingController(text: '$now-04-26');
    final end = TextEditingController(text: '${now + 1}-02-05');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Nuevo año lectivo'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(controller: name, decoration: const InputDecoration(labelText: 'Nombre', helperText: 'Formato 2026-2027')),
          TextField(controller: start, decoration: const InputDecoration(labelText: 'Inicio (AAAA-MM-DD)')),
          TextField(controller: end, decoration: const InputDecoration(labelText: 'Fin (AAAA-MM-DD)')),
        ]),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Crear'))],
      ),
    );
    if (ok != true || !context.mounted) return;
    await guarded(context, () async {
      await ref.read(apiProvider).post('/school-years', data: {'name': name.text.trim(), 'startsOn': start.text.trim(), 'endsOn': end.text.trim()});
      ref.invalidate(yearsProvider);
    });
  }

  Future<void> _promote(BuildContext context, WidgetRef ref, List<Map<String, dynamic>> years) async {
    if (years.length < 2) {
      snack(context, 'Crea el año lectivo siguiente primero.');
      return;
    }
    var from = (years.firstWhere((y) => y['isCurrent'] == true, orElse: () => years.first))['id'] as String;
    var to = years.firstWhere((y) => y['id'] != from)['id'] as String;
    final api = ref.read(apiProvider);
    final go = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: const Text('Promoción de fin de año'),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Pasa a cada estudiante activo al siguiente curso (mismo paralelo), guarda su histórico y deja vigente el año destino. Quienes terminan 7.º egresan.'),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(initialValue: from, decoration: const InputDecoration(labelText: 'Año que termina'), items: [for (final y in years) DropdownMenuItem(value: y['id'] as String, child: Text('${y['name']}'))], onChanged: (v) => set(() => from = v!)),
            DropdownButtonFormField<String>(initialValue: to, decoration: const InputDecoration(labelText: 'Año que inicia'), items: [for (final y in years) DropdownMenuItem(value: y['id'] as String, child: Text('${y['name']}'))], onChanged: (v) => set(() => to = v!)),
          ]),
          actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Ver resumen'))],
        ),
      ),
    );
    if (go != true || !context.mounted) return;
    Map<String, dynamic>? preview;
    if (!await guarded(context, () async => preview = await api.post('/school-years/promote', data: {'fromYearId': from, 'toYearId': to, 'dryRun': true}) as Map<String, dynamic>)) return;
    if (!context.mounted) return;
    final p = preview!;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('¿Confirmar promoción?'),
        content: Text('${p['total']} estudiantes: ${p['promoted']} pasan de curso, ${p['graduated']} egresan y ${p['repeated']} repiten.\n\nEsta acción cierra el año anterior y no se puede deshacer.'),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Promover'))],
      ),
    );
    if (confirm != true || !context.mounted) return;
    await guarded(context, () async {
      await api.post('/school-years/promote', data: {'fromYearId': from, 'toYearId': to});
      ref.invalidate(yearsProvider);
      ref.invalidate(overviewProvider);
      if (context.mounted) snack(context, 'Promoción realizada');
    });
  }

  Future<void> _editInstitution(BuildContext context, WidgetRef ref, Map<String, dynamic> s) async {
    final inst = s['institution'] as Map<String, dynamic>;
    final rules = s['rules'] as Map<String, dynamic>;
    final enabled = <String>{...(s['levels'] as Map)['enabled'].cast<String>()};
    final name = TextEditingController(text: inst['name'] as String);
    final city = TextEditingController(text: inst['city'] as String);
    final days = TextEditingController(text: '${rules['atRiskInactiveDays']}');
    final acc = TextEditingController(text: '${rules['atRiskAccuracy']}');
    final limit = TextEditingController(text: '${rules['defaultDailyLimitMinutes'] ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: const Text('Ajustes de la institución'),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              TextField(controller: name, decoration: const InputDecoration(labelText: 'Nombre de la institución')),
              TextField(controller: city, decoration: const InputDecoration(labelText: 'Ciudad')),
              const SizedBox(height: 12),
              const Text('Niveles habilitados', style: TextStyle(fontWeight: FontWeight.w800)),
              Wrap(spacing: 6, children: [
                for (final l in levelLabels.keys)
                  FilterChip(label: Text(levelLabel(l)), selected: enabled.contains(l), onSelected: (v) => set(() => v ? enabled.add(l) : enabled.remove(l))),
              ]),
              const SizedBox(height: 12),
              TextField(controller: days, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Alerta: días sin actividad')),
              TextField(controller: acc, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Alerta: % de aciertos mínimo')),
              TextField(controller: limit, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Límite diario por defecto (min, vacío = sin límite)')),
            ]),
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')), TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Guardar'))],
        ),
      ),
    );
    if (ok != true || !context.mounted) return;
    final api = ref.read(apiProvider);
    await guarded(context, () async {
      await api.put('/settings/institution', data: {'value': {'name': name.text.trim(), 'city': city.text.trim()}});
      await api.put('/settings/levels', data: {'value': {'enabled': enabled.toList()}});
      await api.put('/settings/rules', data: {'value': {'atRiskInactiveDays': int.tryParse(days.text) ?? 7, 'atRiskAccuracy': int.tryParse(acc.text) ?? 60, 'defaultDailyLimitMinutes': int.tryParse(limit.text)}});
      ref.invalidate(settingsProvider);
      if (context.mounted) snack(context, 'Ajustes guardados');
    });
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final years = ref.watch(yearsProvider);
    final settings = ref.watch(settingsProvider);
    return ListView(padding: const EdgeInsets.all(20), children: [
      Section(
        'Institución',
        child: settings.when(
          loading: () => const LinearProgressIndicator(),
          error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(settingsProvider)),
          data: (s) {
            final inst = s['institution'] as Map<String, dynamic>;
            return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${inst['name']}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
              Text('${inst['city']} · Niveles: ${((s['levels'] as Map)['enabled'] as List).map((l) => levelShort(l as String)).join(', ')}', style: const TextStyle(color: Palette.mute)),
              const SizedBox(height: 10),
              ChunkyButton(label: 'Editar ajustes', icon: Icons.edit_rounded, color: Palette.blue, height: 52, onPressed: () => _editInstitution(context, ref, s)),
            ]);
          },
        ),
      ),
      Section(
        'Años lectivos',
        child: years.when(
          loading: () => const LinearProgressIndicator(),
          error: (e, _) => FriendlyError(error: e, onRetry: () => ref.invalidate(yearsProvider)),
          data: (ys) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            for (final y in ys)
              Card(
                elevation: 0,
                margin: const EdgeInsets.only(bottom: 8),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Palette.line, width: 2)),
                child: ListTile(
                  title: Text('${y['name']}${y['isCurrent'] == true ? '  ·  vigente' : ''}', style: const TextStyle(fontWeight: FontWeight.w900)),
                  subtitle: Text('${(y['startsOn'] as String).substring(0, 10)} → ${(y['endsOn'] as String).substring(0, 10)} · ${y['status']} · ${(y['_count'] as Map)['classrooms']} aulas · ${(y['_count'] as Map)['enrollments']} matrículas'),
                  trailing: y['isCurrent'] == true
                      ? null
                      : TextButton(
                          onPressed: () async {
                            if (await guarded(context, () => ref.read(apiProvider).post('/school-years/${y['id']}/make-current'))) {
                              ref.invalidate(yearsProvider);
                              ref.invalidate(overviewProvider);
                            }
                          },
                          child: const Text('Hacer vigente'),
                        ),
                ),
              ),
            const SizedBox(height: 6),
            Row(children: [
              Expanded(child: ChunkyButton(label: 'Nuevo año', icon: Icons.add_rounded, color: Palette.green, height: 52, onPressed: () => _newYear(context, ref))),
              const SizedBox(width: 10),
              Expanded(child: ChunkyButton(label: 'Promoción', icon: Icons.trending_up_rounded, color: Palette.coral, height: 52, onPressed: () => _promote(context, ref, ys))),
            ]),
          ]),
        ),
      ),
    ]);
  }
}
