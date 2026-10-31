import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:media_kit/media_kit.dart';
import 'package:media_kit_video/media_kit_video.dart';

import '../models/niceclip_models.dart';

/// StudioCanvas (1080x1920 lógico via FittedBox) com arquitetura
/// Single-Decode Multi-Texture (1 único VideoController alimentando simultaneamente
/// Fundo Blur, Gameplay 16:9 e Recorte Facecam via ClipRect com zero drift) e
/// motor de legendas Karaokê a 60/120 FPS via Ticker.
class StudioCanvas extends StatefulWidget {
  final ClipData clip;
  final CaptionStyleConfig captionStyle;
  final bool useBlurBg;
  final ValueChanged<double>? onTimeUpdate;

  const StudioCanvas({
    super.key,
    required this.clip,
    required this.captionStyle,
    this.useBlurBg = true,
    this.onTimeUpdate,
  });

  @override
  State<StudioCanvas> createState() => StudioCanvasState();
}

class StudioCanvasState extends State<StudioCanvas>
    with SingleTickerProviderStateMixin {
  late final Player _player;
  late final VideoController _videoController;
  late final Ticker _ticker;

  double currentRelSec = 0.0;
  bool isPlaying = false;

  @override
  void initState() {
    super.initState();
    _player = Player();
    _videoController = VideoController(_player);
    _openClipMedia();

    _ticker = createTicker((_) {
      final posMs = _player.state.position.inMilliseconds;
      final absSec = posMs / 1000.0;
      final rel = (absSec - widget.clip.startSec)
          .clamp(0.0, widget.clip.durationSec);
      if ((rel - currentRelSec).abs() > 0.008) {
        setState(() {
          currentRelSec = rel;
        });
        widget.onTimeUpdate?.call(rel);
      }
      if (absSec >= widget.clip.endSec && isPlaying) {
        seekRelative(0.0);
      }
    });
    _ticker.start();
  }

  Future<void> _openClipMedia() async {
    if (widget.clip.rawVideoUrl.isEmpty) return;
    await _player.open(Media(widget.clip.rawVideoUrl), play: false);
    await seekRelative(0.0);
  }

  Future<void> togglePlay() async {
    await _player.playOrPause();
    setState(() {
      isPlaying = _player.state.playing;
    });
  }

  Future<void> seekRelative(double relSec) async {
    final clamped = relSec.clamp(0.0, widget.clip.durationSec);
    final absMs = ((widget.clip.startSec + clamped) * 1000).round();
    await _player.seek(Duration(milliseconds: absMs));
    setState(() {
      currentRelSec = clamped;
    });
  }

  @override
  void didUpdateWidget(covariant StudioCanvas oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.clip.rawVideoUrl != widget.clip.rawVideoUrl) {
      _openClipMedia();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _player.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fc = widget.clip.facecam;
    final hasFacecam = fc != null && fc.width >= 64 && fc.height >= 64;

    return AspectRatio(
      aspectRatio: 9 / 16,
      child: FittedBox(
        fit: BoxFit.contain,
        child: SizedBox(
          width: 1080,
          height: 1920,
          child: ClipRect(
            child: Stack(
              fit: StackFit.expand,
              children: [
                // CAMADA 1: Fundo Blur 9:16 (mesma textura de hardware via _videoController)
                if (!hasFacecam && widget.useBlurBg)
                  ImageFiltered(
                    imageFilter: ImageFilter.blur(sigmaX: 28, sigmaY: 28),
                    child: ColorFiltered(
                      colorFilter: ColorFilter.mode(
                        Colors.black.withOpacity(0.35),
                        BlendMode.darken,
                      ),
                      child: FittedBox(
                        fit: BoxFit.cover,
                        child: SizedBox(
                          width: 1920,
                          height: 1080,
                          child: Video(
                            controller: _videoController,
                            controls: NoVideoControls,
                          ),
                        ),
                      ),
                    ),
                  )
                else
                  Container(color: Colors.black),

                // CAMADA 2 & 3: Split Facecam (1080x640) + Gameplay (1080x1280) OU Gameplay Centralizado
                if (hasFacecam)
                  Column(
                    children: [
                      // Topo: Facecam recortada da mesma textura decodificada (Zero Drift)
                      SizedBox(
                        width: 1080,
                        height: 640,
                        child: ClipRect(
                          child: FittedBox(
                            fit: BoxFit.cover,
                            child: SizedBox(
                              width: fc.width,
                              height: fc.height,
                              child: OverflowBox(
                                maxWidth: 1920,
                                maxHeight: 1080,
                                alignment: Alignment.topLeft,
                                child: Transform.translate(
                                  offset: Offset(-fc.x, -fc.y),
                                  child: SizedBox(
                                    width: 1920,
                                    height: 1080,
                                    child: Video(
                                      controller: _videoController,
                                      controls: NoVideoControls,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                      // Base: Gameplay (1080x1280)
                      SizedBox(
                        width: 1080,
                        height: 1280,
                        child: FittedBox(
                          fit: BoxFit.cover,
                          child: SizedBox(
                            width: 1920,
                            height: 1080,
                            child: Video(
                              controller: _videoController,
                              controls: NoVideoControls,
                            ),
                          ),
                        ),
                      ),
                    ],
                  )
                else
                  Center(
                    child: SizedBox(
                      width: 1080,
                      height: 608,
                      child: Video(
                        controller: _videoController,
                        controls: NoVideoControls,
                      ),
                    ),
                  ),

                // CAMADA 4: Efeitos Visuais Ativos na Timeline (Rage Mode / Flash / Overlays)
                ..._buildActiveVisualEffects(),

                // CAMADA 5: Motor de Legendas Karaokê a 60/120 FPS
                _buildKaraokeOverlay(),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _buildActiveVisualEffects() {
    final widgets = <Widget>[];
    for (final eff in widget.clip.effects) {
      if (currentRelSec < eff.startSec || currentRelSec > eff.endSec) continue;
      if (eff.type == 'rage-mode') {
        widgets.add(
          IgnorePointer(
            child: Container(
              color: Colors.redAccent.withOpacity(0.18),
            ),
          ),
        );
      } else if (eff.type == 'image-overlay' && eff.imageUrl != null) {
        widgets.add(
          Positioned(
            left: (eff.positionX / 100.0) * 1080 - 120,
            top: (eff.positionY / 100.0) * 1920 - 120,
            child: Transform.scale(
              scale: eff.scale,
              child: Image.network(
                eff.imageUrl!,
                width: 240,
                height: 240,
                fit: BoxFit.contain,
              ),
            ),
          ),
        );
      }
    }
    return widgets;
  }

  Widget _buildKaraokeOverlay() {
    final words = widget.clip.captions;
    if (words.isEmpty) return const SizedBox.shrink();

    final perBlock = widget.captionStyle.wordsPerBlock.clamp(1, 6);
    List<CaptionWord>? activeBlock;
    int activeIdx = -1;

    for (int i = 0; i < words.length; i += perBlock) {
      final end = (i + perBlock < words.length) ? i + perBlock : words.length;
      final block = words.sublist(i, end);
      if (currentRelSec >= block.first.start - 0.08 &&
          currentRelSec <= block.last.end + 0.15) {
        activeBlock = block;
        for (int j = 0; j < block.length; j++) {
          if (currentRelSec >= block[j].start &&
              currentRelSec <= block[j].end + 0.1) {
            activeIdx = j;
          }
        }
        break;
      }
    }

    if (activeBlock == null) return const SizedBox.shrink();

    final topPx = (widget.captionStyle.positionY / 100.0) * 1920.0 - 60.0;
    return Positioned(
      left: 40,
      right: 40,
      top: topPx.clamp(100.0, 1750.0),
      child: Center(
        child: Wrap(
          alignment: WrapAlignment.center,
          spacing: 18,
          children: List.generate(activeBlock.length, (idx) {
            final w = activeBlock![idx];
            final isHighlighted = idx == activeIdx;
            final txt = widget.captionStyle.allCaps
                ? w.text.toUpperCase()
                : w.text;
            return AnimatedScale(
              duration: const Duration(milliseconds: 90),
              scale: isHighlighted ? 1.12 : 1.0,
              child: Stack(
                children: [
                  // Contorno vetorial (Stroke)
                  Text(
                    txt,
                    style: TextStyle(
                      fontFamily: widget.captionStyle.fontFamily,
                      fontSize: widget.captionStyle.fontSize.toDouble(),
                      fontWeight: FontWeight.w900,
                      foreground: Paint()
                        ..style = PaintingStyle.stroke
                        ..strokeWidth =
                            widget.captionStyle.strokeWidth.toDouble()
                        ..color = Colors.black,
                    ),
                  ),
                  // Preenchimento (Primary vs Highlight)
                  Text(
                    txt,
                    style: TextStyle(
                      fontFamily: widget.captionStyle.fontFamily,
                      fontSize: widget.captionStyle.fontSize.toDouble(),
                      fontWeight: FontWeight.w900,
                      color: isHighlighted
                          ? const Color(0xFFFFE600)
                          : Colors.white,
                    ),
                  ),
                ],
              ),
            );
          }),
        ),
      ),
    );
  }
}

