import 'package:flutter/material.dart';
import '../models/niceclip_models.dart';

/// Timeline Multi-Track de alta performance usando CustomPainter a 60/120 FPS
/// para régua de tempo, blocos de legendas Karaokê, faixas de efeitos e agulha (Playhead).
class NLETimeline extends StatelessWidget {
  final ClipData clip;
  final double currentRelSec;
  final ValueChanged<double> onSeek;

  const NLETimeline({
    super.key,
    required this.clip,
    required this.currentRelSec,
    required this.onSeek,
  });

  @override
  Widget build(BuildContext context) {
    final totalDur = clip.durationSec > 0 ? clip.durationSec : 30.0;
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        return GestureDetector(
          onTapDown: (d) {
            final sec = (d.localPosition.dx / width) * totalDur;
            onSeek(sec.clamp(0.0, totalDur));
          },
          onHorizontalDragUpdate: (d) {
            final sec = (d.localPosition.dx / width) * totalDur;
            onSeek(sec.clamp(0.0, totalDur));
          },
          child: Container(
            height: 155,
            decoration: const BoxDecoration(
              color: Color(0xFF0E1017),
              border: Border(top: BorderSide(color: Colors.white12)),
            ),
            child: CustomPaint(
              size: Size(width, 155),
              painter: _TimelinePainter(
                clip: clip,
                currentRelSec: currentRelSec,
                totalDur: totalDur,
              ),
            ),
          ),
        );
      },
    );
  }
}

class _TimelinePainter extends CustomPainter {
  final ClipData clip;
  final double currentRelSec;
  final double totalDur;

  _TimelinePainter({
    required this.clip,
    required this.currentRelSec,
    required this.totalDur,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final tickPaint = Paint()
      ..color = Colors.white24
      ..strokeWidth = 1;

    // 1. Régua superior de segundos
    final stepSec = totalDur > 40 ? 5 : 2;
    for (int s = 0; s <= totalDur.ceil(); s += stepSec) {
      final x = (s / totalDur) * size.width;
      canvas.drawLine(Offset(x, 0), Offset(x, 14), tickPaint);
    }

    // 2. Faixa 1: Vídeo & Energia Acústica (y: 26..62)
    final videoTrackRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(0, 26, size.width, 34),
      const Radius.circular(6),
    );
    canvas.drawRRect(
      videoTrackRect,
      Paint()..color = const Color(0xFF1D2436),
    );

    // 3. Faixa 2: Blocos de Legendas Karaokê (y: 68..98)
    final capPaint = Paint()..color = const Color(0xFF7C4DFF).withOpacity(0.75);
    for (final w in clip.captions) {
      final x1 = (w.start / totalDur) * size.width;
      final x2 = (w.end / totalDur) * size.width;
      final wPx = (x2 - x1).clamp(3.0, size.width);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x1, 68, wPx, 28),
          const Radius.circular(4),
        ),
        capPaint,
      );
    }

    // 4. Faixa 3: Efeitos Visuais & Sonoros (y: 104..136)
    final effPaint = Paint()..color = const Color(0xFF00E5FF).withOpacity(0.8);
    for (final eff in clip.effects) {
      final x1 = (eff.startSec / totalDur) * size.width;
      final x2 = (eff.endSec / totalDur) * size.width;
      final wPx = (x2 - x1).clamp(8.0, size.width);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x1, 104, wPx, 28),
          const Radius.circular(4),
        ),
        effPaint,
      );
    }

    // 5. Agulha de Reprodução (Playhead) a 60/120 FPS
    final playheadX = ((currentRelSec / totalDur) * size.width)
        .clamp(0.0, size.width);
    final playheadPaint = Paint()
      ..color = const Color(0xFFFFE600)
      ..strokeWidth = 2.5;
    canvas.drawLine(
      Offset(playheadX, 0),
      Offset(playheadX, size.height),
      playheadPaint,
    );
    canvas.drawCircle(Offset(playheadX, 8), 6, playheadPaint);
  }

  @override
  bool shouldRepaint(covariant _TimelinePainter oldDelegate) =>
      oldDelegate.currentRelSec != currentRelSec ||
      oldDelegate.clip != clip;
}

