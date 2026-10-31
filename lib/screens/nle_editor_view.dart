import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/niceclip_models.dart';
import '../services/studio_controller.dart';
import '../widgets/nle_timeline.dart';
import '../widgets/source_crop_modal.dart';
import '../widgets/studio_canvas.dart';

class NLEEditorView extends StatefulWidget {
  const NLEEditorView({super.key});

  @override
  State<NLEEditorView> createState() => _NLEEditorViewState();
}

class _NLEEditorViewState extends State<NLEEditorView> {
  final GlobalKey<StudioCanvasState> _canvasKey =
      GlobalKey<StudioCanvasState>();
  double _currentRelSec = 0.0;

  @override
  Widget build(BuildContext context) {
    final ctrl = context.watch<StudioController>();
    final clip = ctrl.activeClip;

    if (clip == null) {
      return const Center(
        child: Text(
          'Selecione um corte na Galeria de Lives para abrir no Editor NLE 9:16.',
          style: TextStyle(color: Colors.white60, fontSize: 16),
        ),
      );
    }

    return Column(
      children: [
        Expanded(
          child: Row(
            children: [
              // Painel Esquerdo: Lista de Palavras Karaokê e Estilo de Legenda
              Container(
                width: 340,
                padding: const EdgeInsets.all(16),
                decoration: const BoxDecoration(
                  color: Color(0xFF121621),
                  border: Border(right: BorderSide(color: Colors.white12)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      clip.title,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        ElevatedButton.icon(
                          onPressed: () {
                            showDialog(
                              context: context,
                              builder: (_) => SourceCropModal(
                                initialBox: clip.facecam ??
                                    FacecamBox(
                                        x: 40, y: 40, width: 420, height: 315),
                                onApply: (box) {
                                  setState(() {
                                    clip.facecam = box;
                                  });
                                  ctrl.saveClipEdits();
                                },
                              ),
                            );
                          },
                          icon: const Icon(Icons.crop, size: 16),
                          label: const Text('Facecam 16:9'),
                        ),
                        const SizedBox(width: 8),
                        OutlinedButton.icon(
                          onPressed: () {
                            setState(() {
                              clip.effects.add(
                                VisualEffectItem(
                                  id: 'eff_${DateTime.now().millisecondsSinceEpoch}',
                                  type: 'rage-mode',
                                  name: 'Rage Mode',
                                  startSec: _currentRelSec,
                                  endSec: (_currentRelSec + 3.0)
                                      .clamp(0.0, clip.durationSec),
                                ),
                              );
                            });
                            ctrl.saveClipEdits();
                          },
                          icon: const Icon(Icons.whatshot, size: 16),
                          label: const Text('+ Rage FX'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Legendas Karaokê (Word-Level)',
                      style: TextStyle(
                          color: Colors.white70, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 8),
                    Expanded(
                      child: ListView.builder(
                        itemCount: clip.captions.length,
                        itemBuilder: (context, idx) {
                          final w = clip.captions[idx];
                          final active = _currentRelSec >= w.start &&
                              _currentRelSec <= w.end;
                          return ListTile(
                            dense: true,
                            selected: active,
                            title: Text(
                              w.text,
                              style: TextStyle(
                                color: active
                                    ? const Color(0xFFFFE600)
                                    : Colors.white,
                                fontWeight: active
                                    ? FontWeight.bold
                                    : FontWeight.normal,
                              ),
                            ),
                            trailing: Text(
                              '${w.start.toStringAsFixed(2)}s',
                              style: const TextStyle(
                                  color: Colors.white38, fontSize: 11),
                            ),
                            onTap: () =>
                                _canvasKey.currentState?.seekRelative(w.start),
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),

              // Centro: StudioCanvas 1080x1920 (Single-Decode Multi-Texture)
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Center(
                          child: StudioCanvas(
                            key: _canvasKey,
                            clip: clip,
                            captionStyle: ctrl.captionStyle,
                            useBlurBg: ctrl.useBlurBg,
                            onTimeUpdate: (rel) {
                              setState(() {
                                _currentRelSec = rel;
                              });
                            },
                          ),
                        ),
                      ),
                    ),
                    // Controles de Transporte e Botão de Exportação MP4 9:16
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          IconButton(
                            onPressed: () =>
                                _canvasKey.currentState?.togglePlay(),
                            icon: const Icon(Icons.play_circle_fill,
                                color: Colors.white, size: 38),
                          ),
                          const SizedBox(width: 14),
                          Text(
                            '${_currentRelSec.toStringAsFixed(2)}s / ${clip.durationSec.toStringAsFixed(2)}s',
                            style: const TextStyle(
                                color: Colors.white70, fontSize: 13),
                          ),
                          const SizedBox(width: 24),
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF00E5FF),
                              foregroundColor: Colors.black,
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 20, vertical: 14),
                            ),
                            onPressed: ctrl.isRendering
                                ? null
                                : () => ctrl.exportActiveClip(),
                            icon: const Icon(Icons.movie_creation_outlined),
                            label: Text(
                              ctrl.isRendering
                                  ? 'Exportando (${ctrl.renderProgress.toStringAsFixed(0)}%)...'
                                  : 'Exportar MP4 9:16 (go-niceclip-render)',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // Base: Timeline Multi-Track a 60/120 FPS com CustomPainter
        NLETimeline(
          clip: clip,
          currentRelSec: _currentRelSec,
          onSeek: (sec) => _canvasKey.currentState?.seekRelative(sec),
        ),
      ],
    );
  }
}

