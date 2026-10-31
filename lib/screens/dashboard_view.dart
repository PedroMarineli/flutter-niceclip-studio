import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/niceclip_models.dart';
import '../services/studio_controller.dart';

class DashboardView extends StatefulWidget {
  final VoidCallback onOpenEditor;

  const DashboardView({super.key, required this.onOpenEditor});

  @override
  State<DashboardView> createState() => _DashboardViewState();
}

class _DashboardViewState extends State<DashboardView> {
  final TextEditingController _urlCtrl = TextEditingController();

  @override
  void dispose() {
    _urlCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ctrl = context.watch<StudioController>();

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Barra de Submissão de Vídeo / Live + Status dos 5 Estágios
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: const Color(0xFF141824),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Colors.white12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _urlCtrl,
                        style: const TextStyle(color: Colors.white),
                        decoration: InputDecoration(
                          hintText:
                              'Cole a URL da Live (YouTube/Twitch) ou caminho de vídeo local (.mp4)...',
                          hintStyle: const TextStyle(color: Colors.white38),
                          filled: true,
                          fillColor: const Color(0xFF0B0E17),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 14),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF7C4DFF),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 22, vertical: 18),
                      ),
                      onPressed: () {
                        final val = _urlCtrl.text.trim();
                        if (val.isEmpty) return;
                        if (val.startsWith('http')) {
                          ctrl.submitVideoJob(videoUrl: val);
                        } else {
                          ctrl.submitVideoJob(filePath: val);
                        }
                      },
                      icon: const Icon(Icons.bolt),
                      label: const Text('Gerar Cortes Virais'),
                    ),
                  ],
                ),
                if (ctrl.activeJobProgress != null) ...[
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${ctrl.activeJobProgress!.stage} — ${ctrl.activeJobProgress!.message}',
                        style: const TextStyle(
                            color: Color(0xFF00E5FF),
                            fontWeight: FontWeight.w600),
                      ),
                      Text(
                        '${ctrl.activeJobProgress!.progress.toStringAsFixed(0)}%',
                        style: const TextStyle(
                            color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  LinearProgressIndicator(
                    value: (ctrl.activeJobProgress!.progress / 100.0)
                        .clamp(0.0, 1.0),
                    backgroundColor: Colors.white12,
                    color: const Color(0xFF00E5FF),
                    minHeight: 8,
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Filtros de Tier (Todos / Tier S / Tier A / Tier B)
          Row(
            children: [
              const Text(
                'Galeria de Lives & Cortes Virais',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              for (final tier in ['ALL', 'S', 'A', 'B'])
                Padding(
                  padding: const EdgeInsets.only(left: 8),
                  child: ChoiceChip(
                    label: Text(tier == 'ALL' ? 'Todos' : 'Tier $tier'),
                    selected: ctrl.selectedTierFilter == tier,
                    onSelected: (_) {
                      ctrl.selectedTierFilter = tier;
                      ctrl.notifyListeners();
                    },
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),

          // Lista de Lives e Cortes
          Expanded(
            child: ListView.builder(
              itemCount: ctrl.lives.length,
              itemBuilder: (context, idx) {
                final live = ctrl.lives[idx];
                final filteredClips = live.clips.where((c) {
                  if (ctrl.selectedTierFilter == 'ALL') return true;
                  return c.tier == ctrl.selectedTierFilter;
                }).toList();

                return Container(
                  margin: const EdgeInsets.only(bottom: 20),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF141824),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.white10),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${live.videoTitle} (${filteredClips.length} cortes)',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 12,
                        runSpacing: 12,
                        children: filteredClips.map((ClipData clip) {
                          return InkWell(
                            onTap: () {
                              ctrl.selectClip(clip);
                              widget.onOpenEditor();
                            },
                            child: Container(
                              width: 280,
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: const Color(0xFF0D1018),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: Colors.white12),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: clip.tier == 'S'
                                              ? const Color(0xFFFFE600)
                                              : const Color(0xFF00E5FF),
                                          borderRadius:
                                              BorderRadius.circular(6),
                                        ),
                                        child: Text(
                                          'TIER ${clip.tier} • ${clip.viralScore.toStringAsFixed(0)} pts',
                                          style: const TextStyle(
                                            color: Colors.black,
                                            fontWeight: FontWeight.w900,
                                            fontSize: 11,
                                          ),
                                        ),
                                      ),
                                      Text(
                                        '${clip.durationSec.toStringAsFixed(1)}s',
                                        style: const TextStyle(
                                            color: Colors.white54,
                                            fontSize: 12),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    clip.title,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    clip.description,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: Colors.white60,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

