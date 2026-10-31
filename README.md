# flutter-niceclip-studio 📱💻

Aplicativo NLE Vertical 9:16 (`1080x1920`) multiplataforma (Windows Desktop / Web / Mobile) da **NiceClip v4.0**, utilizando `media_kit` com **Single-Decode Multi-Texture** e `CustomPainter` Timeline a 60/120 FPS.

## Estrutura
- `lib/models/niceclip_models.dart`: Contratos tipados sincronizados com `go-niceclip-pkg`.
- `lib/services/studio_controller.dart`: Cliente REST + WebSocket em tempo real (`/api/ws/jobs/{id}`).
- `lib/screens/dashboard_view.dart`: Submissão de Lives, telemetria das 5 etapas e galeria com filtro por Tier (`S`/`A`/`B`).
- `lib/screens/nle_editor_view.dart`: Estúdio NLE 9:16 completo.
- `lib/widgets/studio_canvas.dart`: Canvas lógico `1080x1920` via `FittedBox` + `media_kit` Single-Decode Multi-Texture + Legendas Karaokê a 60 FPS (`Ticker`).
- `lib/widgets/source_crop_modal.dart`: Modal interativo 16:9 para recorte da Facecam.
- `lib/widgets/nle_timeline.dart`: Timeline Multi-Track com `CustomPainter`.

