import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:web_socket_channel/web_socket_channel.dart';

import '../models/niceclip_models.dart';

class StudioController extends ChangeNotifier {
  final String baseUrl;
  List<LiveGroup> lives = [];
  List<ExportItem> exports = [];
  Map<String, dynamic> systemConfig = {};
  Map<String, dynamic> diagnostics = {};

  ClipData? activeClip;
  CaptionStyleConfig captionStyle = CaptionStyleConfig();
  bool useBlurBg = true;
  bool audioNormalize = true;
  String selectedTierFilter = 'ALL';

  bool isLoading = false;
  bool isRendering = false;
  double renderProgress = 0.0;
  String renderMessage = '';

  JobProgressEvent? activeJobProgress;
  WebSocketChannel? _jobWs;
  WebSocketChannel? _renderWs;

  StudioController({this.baseUrl = 'http://localhost:8000'});

  String get wsBaseUrl => baseUrl.replaceFirst('http', 'ws');

  Future<void> initialize() async {
    isLoading = true;
    notifyListeners();
    await Future.wait([
      fetchLives(),
      fetchExports(),
      fetchConfig(),
      fetchDiagnostics(),
    ]);
    isLoading = false;
    notifyListeners();
  }

  Future<void> fetchLives() async {
    try {
      final res = await http.get(Uri.parse('$baseUrl/api/lives'));
      if (res.statusCode == 200) {
        final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
        lives = list
            .map((e) => LiveGroup.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
        if (activeClip == null &&
            lives.isNotEmpty &&
            lives.first.clips.isNotEmpty) {
          activeClip = lives.first.clips.first;
        }
        notifyListeners();
      }
    } catch (e) {
      debugPrint('Erro ao carregar lives: $e');
    }
  }

  Future<void> fetchExports() async {
    try {
      final res = await http.get(Uri.parse('$baseUrl/api/exports'));
      if (res.statusCode == 200) {
        final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
        exports = list
            .map(
                (e) => ExportItem.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
        notifyListeners();
      }
    } catch (e) {
      debugPrint('Erro ao carregar exports: $e');
    }
  }

  Future<void> fetchConfig() async {
    try {
      final res = await http.get(Uri.parse('$baseUrl/api/config'));
      if (res.statusCode == 200) {
        systemConfig =
            jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
        notifyListeners();
      }
    } catch (_) {}
  }

  Future<void> fetchDiagnostics() async {
    try {
      final res = await http.get(Uri.parse('$baseUrl/api/system/diagnostics'));
      if (res.statusCode == 200) {
        diagnostics =
            jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
        notifyListeners();
      }
    } catch (_) {}
  }

  Future<void> submitVideoJob({
    String? videoUrl,
    String? filePath,
    String whisperModel = 'large-v3-turbo',
    int maxClips = 8,
  }) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/jobs/process'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        if (videoUrl != null && videoUrl.isNotEmpty) 'video_url': videoUrl,
        if (filePath != null && filePath.isNotEmpty) 'file_path': filePath,
        'whisper_model': whisperModel,
        'max_clips': maxClips,
        'detect_facecam': true,
        'generate_copywriting': true,
      }),
    );
    if (res.statusCode == 202 || res.statusCode == 200) {
      final data =
          jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      final jobId = data['job_id'].toString();
      activeJobProgress = JobProgressEvent(
        jobId: jobId,
        status: 'QUEUED',
        progress: 2.0,
        stage: 'Na Fila',
        message: 'Job registrado no PostgreSQL...',
      );
      notifyListeners();
      _connectJobWebSocket(jobId);
    }
  }

  void _connectJobWebSocket(String jobId) {
    _jobWs?.sink.close();
    _jobWs =
        WebSocketChannel.connect(Uri.parse('$wsBaseUrl/api/ws/jobs/$jobId'));
    _jobWs!.stream.listen((raw) {
      try {
        final map = jsonDecode(raw.toString()) as Map<String, dynamic>;
        final ev = JobProgressEvent.fromJson(map);
        activeJobProgress = ev;
        notifyListeners();
        if (ev.status == 'COMPLETED') {
          fetchLives();
        }
      } catch (_) {}
    });
  }

  void selectClip(ClipData clip) {
    activeClip = clip;
    notifyListeners();
  }

  Future<void> saveClipEdits() async {
    final clip = activeClip;
    if (clip == null) return;
    await http.patch(
      Uri.parse('$baseUrl/api/clips/${clip.clipId}'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'title': clip.title,
        'description': clip.description,
        'hashtags': clip.hashtags,
        'tier': clip.tier,
        'startSec': clip.startSec,
        'endSec': clip.endSec,
        'captions': clip.captions.map((c) => c.toJson()).toList(),
        'effects': clip.effects.map((e) => e.toJson()).toList(),
      }),
    );
    await fetchLives();
  }

  Future<Map<String, dynamic>?> exportActiveClip() async {
    final clip = activeClip;
    if (clip == null) return null;

    isRendering = true;
    renderProgress = 5.0;
    renderMessage = 'Iniciando fila Redis niceclip:queue:render...';
    notifyListeners();

    _renderWs?.sink.close();
    _renderWs = WebSocketChannel.connect(
        Uri.parse('$wsBaseUrl/api/ws/jobs/${clip.clipId}'));
    _renderWs!.stream.listen((raw) {
      try {
        final map = jsonDecode(raw.toString()) as Map<String, dynamic>;
        final ev = JobProgressEvent.fromJson(map);
        renderProgress = ev.progress;
        renderMessage = ev.message;
        notifyListeners();
      } catch (_) {}
    });

    try {
      final res = await http.post(
        Uri.parse('$baseUrl/api/clips/${clip.clipId}/render'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'startSec': clip.startSec,
          'endSec': clip.endSec,
          'tracking': {
            'facecam': clip.facecam?.toJson(),
          },
          'captionStyle': captionStyle.toJson(),
          'captions': clip.captions.map((c) => c.toJson()).toList(),
          'effects': clip.effects.map((e) => e.toJson()).toList(),
          'useBlurBg': useBlurBg,
          'audioNormalize': audioNormalize,
        }),
      );
      isRendering = false;
      await fetchExports();
      notifyListeners();
      if (res.statusCode == 200) {
        return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      }
    } catch (e) {
      isRendering = false;
      renderMessage = 'Erro na exportação: $e';
      notifyListeners();
    }
    return null;
  }

  @override
  void dispose() {
    _jobWs?.sink.close();
    _renderWs?.sink.close();
    super.dispose();
  }
}

