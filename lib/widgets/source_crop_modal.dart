import 'package:flutter/material.dart';
import '../models/niceclip_models.dart';

/// SourceCropModal 16:9 interativo para ajuste fino da Bounding Box da Facecam
/// no espaço 1920x1080 do vídeo original.
class SourceCropModal extends StatefulWidget {
  final FacecamBox initialBox;
  final ValueChanged<FacecamBox> onApply;

  const SourceCropModal({
    super.key,
    required this.initialBox,
    required this.onApply,
  });

  @override
  State<SourceCropModal> createState() => _SourceCropModalState();
}

class _SourceCropModalState extends State<SourceCropModal> {
  late double x;
  late double y;
  late double width;
  late double height;

  @override
  void initState() {
    super.initState();
    x = widget.initialBox.x;
    y = widget.initialBox.y;
    width = widget.initialBox.width;
    height = widget.initialBox.height;
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: const Color(0xFF141720),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Container(
        width: 760,
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Recorte Interativo da Facecam (1920x1080)',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close, color: Colors.white70),
                ),
              ],
            ),
            const SizedBox(height: 16),
            AspectRatio(
              aspectRatio: 16 / 9,
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final scaleX = constraints.maxWidth / 1920.0;
                  final scaleY = constraints.maxHeight / 1080.0;
                  return Container(
                    decoration: BoxDecoration(
                      color: const Color(0xFF0B0D13),
                      border: Border.all(color: Colors.white24),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Stack(
                      children: [
                        const Center(
                          child: Text(
                            'Arraste a caixa ciano sobre a webcam do streamer (16:9)',
                            style: TextStyle(color: Colors.white38),
                          ),
                        ),
                        Positioned(
                          left: x * scaleX,
                          top: y * scaleY,
                          width: width * scaleX,
                          height: height * scaleY,
                          child: GestureDetector(
                            onPanUpdate: (details) {
                              setState(() {
                                x = (x + details.delta.dx / scaleX)
                                    .clamp(0.0, 1920.0 - width);
                                y = (y + details.delta.dy / scaleY)
                                    .clamp(0.0, 1080.0 - height);
                              });
                            },
                            child: Container(
                              decoration: BoxDecoration(
                                color: Colors.cyanAccent.withOpacity(0.18),
                                border: Border.all(
                                    color: Colors.cyanAccent, width: 2.5),
                              ),
                              child: Center(
                                child: Text(
                                  'FACECAM (${width.round()}x${height.round()})',
                                  style: const TextStyle(
                                    color: Colors.cyanAccent,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Cancelar'),
                ),
                const SizedBox(width: 12),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF00E5FF),
                    foregroundColor: Colors.black,
                  ),
                  onPressed: () {
                    widget.onApply(
                      FacecamBox(x: x, y: y, width: width, height: height),
                    );
                    Navigator.of(context).pop();
                  },
                  icon: const Icon(Icons.check),
                  label: const Text('Aplicar Recorte Facecam'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

