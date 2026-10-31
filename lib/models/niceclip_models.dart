// Modelos de domínio tipados do flutter-niceclip-studio v4.0 sincronizados com go-niceclip-pkg.
library niceclip_models;

class CaptionWord {
  String text;
  double start;
  double end;
  String speaker;

  CaptionWord({
    required this.text,
    required this.start,
    required this.end,
    this.speaker = 'SPEAKER_00',
  });

  factory CaptionWord.fromJson(Map<String, dynamic> json) => CaptionWord(
        text: (json['text'] ?? '').toString(),
        start: (json['start'] as num?)?.toDouble() ?? 0.0,
        end: (json['end'] as num?)?.toDouble() ?? 0.4,
        speaker: (json['speaker'] ?? 'SPEAKER_00').toString(),
      );

  Map<String, dynamic> toJson() => {
        'text': text,
        'start': start,
        'end': end,
        'speaker': speaker,
      };
}

class CaptionStyleConfig {
  String fontFamily;
  int fontSize;
  String primaryColor;
  String highlightColor;
  String strokeColor;
  int strokeWidth;
  double positionY;
  int wordsPerBlock;
  bool allCaps;
  String animationType;
  bool boxBackground;
  String boxColor;
  double boxOpacity;

  CaptionStyleConfig({
    this.fontFamily = 'Montserrat',
    this.fontSize = 72,
    this.primaryColor = '#FFFFFF',
    this.highlightColor = '#FFE600',
    this.strokeColor = '#000000',
    this.strokeWidth = 8,
    this.positionY = 72.0,
    this.wordsPerBlock = 2,
    this.allCaps = true,
    this.animationType = 'pop-in',
    this.boxBackground = false,
    this.boxColor = '#000000',
    this.boxOpacity = 0.75,
  });

  Map<String, dynamic> toJson() => {
        'fontFamily': fontFamily,
        'fontSize': fontSize,
        'primaryColor': primaryColor,
        'highlightColor': highlightColor,
        'strokeColor': strokeColor,
        'strokeWidth': strokeWidth,
        'positionY': positionY,
        'wordsPerBlock': wordsPerBlock,
        'allCaps': allCaps,
        'animationType': animationType,
        'boxBackground': boxBackground,
        'boxColor': boxColor,
        'boxOpacity': boxOpacity,
      };
}

class FacecamBox {
  double x;
  double y;
  double width;
  double height;

  FacecamBox({
    required this.x,
    required this.y,
    required this.width,
    required this.height,
  });

  factory FacecamBox.fromJson(Map<String, dynamic> json) => FacecamBox(
        x: (json['x'] as num?)?.toDouble() ?? 40.0,
        y: (json['y'] as num?)?.toDouble() ?? 40.0,
        width: (json['width'] as num?)?.toDouble() ?? 420.0,
        height: (json['height'] as num?)?.toDouble() ?? 315.0,
      );

  Map<String, dynamic> toJson() => {
        'x': x,
        'y': y,
        'width': width,
        'height': height,
      };
}

class VisualEffectItem {
  String id;
  String type;
  String name;
  double startSec;
  double endSec;
  String? imageUrl;
  String? audioUrl;
  double positionX;
  double positionY;
  double scale;

  VisualEffectItem({
    required this.id,
    required this.type,
    required this.name,
    required this.startSec,
    required this.endSec,
    this.imageUrl,
    this.audioUrl,
    this.positionX = 50.0,
    this.positionY = 25.0,
    this.scale = 1.0,
  });

  factory VisualEffectItem.fromJson(Map<String, dynamic> json) =>
      VisualEffectItem(
        id: (json['id'] ?? 'eff_${DateTime.now().millisecondsSinceEpoch}')
            .toString(),
        type: (json['type'] ?? 'color-grade').toString(),
        name: (json['name'] ?? json['type'] ?? 'Efeito').toString(),
        startSec: (json['startSec'] as num?)?.toDouble() ?? 0.0,
        endSec: (json['endSec'] as num?)?.toDouble() ?? 3.0,
        imageUrl: json['imageUrl']?.toString(),
        audioUrl: json['audioUrl']?.toString(),
        positionX: (json['positionX'] as num?)?.toDouble() ?? 50.0,
        positionY: (json['positionY'] as num?)?.toDouble() ?? 25.0,
        scale: (json['scale'] as num?)?.toDouble() ?? 1.0,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type,
        'name': name,
        'startSec': startSec,
        'endSec': endSec,
        if (imageUrl != null) 'imageUrl': imageUrl,
        if (audioUrl != null) 'audioUrl': audioUrl,
        'positionX': positionX,
        'positionY': positionY,
        'scale': scale,
      };
}

class ClipData {
  final String clipId;
  final String jobId;
  final String liveTitle;
  String tier;
  double viralScore;
  double startSec;
  double endSec;
  double durationSec;
  final String rawVideoUrl;
  String title;
  String description;
  List<String> hashtags;
  String reasoning;
  FacecamBox? facecam;
  List<CaptionWord> captions;
  List<VisualEffectItem> effects;

  ClipData({
    required this.clipId,
    required this.jobId,
    required this.liveTitle,
    required this.tier,
    required this.viralScore,
    required this.startSec,
    required this.endSec,
    required this.durationSec,
    required this.rawVideoUrl,
    required this.title,
    required this.description,
    required this.hashtags,
    this.reasoning = '',
    this.facecam,
    required this.captions,
    required this.effects,
  });

  factory ClipData.fromJson(Map<String, dynamic> json) {
    final meta = (json['metadata'] as Map<String, dynamic>?) ?? {};
    final tracking = (json['tracking'] as Map<String, dynamic>?) ?? {};
    final fcRaw = tracking['facecam'] as Map<String, dynamic>?;
    final rawCaps = (json['captions'] as List?) ?? [];
    final rawEffs = (json['effects'] as List?) ?? [];
    final rawTags = (meta['hashtags'] as List?) ?? ['#shorts', '#viral'];

    return ClipData(
      clipId: (json['clipId'] ?? json['clip_id'] ?? '').toString(),
      jobId: (json['jobId'] ?? json['job_id'] ?? '').toString(),
      liveTitle: (json['liveTitle'] ?? json['live_title'] ?? 'Live').toString(),
      tier: (json['tier'] ?? 'S').toString(),
      viralScore: (json['viralScore'] as num?)?.toDouble() ?? 90.0,
      startSec: (json['startSec'] as num?)?.toDouble() ?? 0.0,
      endSec: (json['endSec'] as num?)?.toDouble() ?? 30.0,
      durationSec: (json['durationSec'] as num?)?.toDouble() ?? 30.0,
      rawVideoUrl: (json['rawVideoUrl'] ?? '').toString(),
      title: (meta['title'] ?? 'Corte Viral').toString(),
      description: (meta['description'] ?? '').toString(),
      hashtags: rawTags.map((e) => e.toString()).toList(),
      reasoning: (meta['reasoning'] ?? '').toString(),
      facecam: fcRaw != null ? FacecamBox.fromJson(fcRaw) : null,
      captions: rawCaps
          .map((e) => CaptionWord.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
      effects: rawEffs
          .map((e) =>
              VisualEffectItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
    );
  }
}

class LiveGroup {
  final String jobId;
  String videoTitle;
  final String? videoUrl;
  final String rawVideoUrl;
  final double createdAt;
  final double? videoDuration;
  final List<ClipData> clips;

  LiveGroup({
    required this.jobId,
    required this.videoTitle,
    this.videoUrl,
    required this.rawVideoUrl,
    required this.createdAt,
    this.videoDuration,
    required this.clips,
  });

  factory LiveGroup.fromJson(Map<String, dynamic> json) {
    final rawClips = (json['clips'] as List?) ?? [];
    return LiveGroup(
      jobId: (json['job_id'] ?? '').toString(),
      videoTitle: (json['video_title'] ?? 'Live Stream').toString(),
      videoUrl: json['video_url']?.toString(),
      rawVideoUrl: (json['raw_video_url'] ?? '').toString(),
      createdAt: (json['created_at'] as num?)?.toDouble() ?? 0.0,
      videoDuration: (json['video_duration'] as num?)?.toDouble(),
      clips: rawClips
          .map((e) => ClipData.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
    );
  }
}

class JobProgressEvent {
  final String jobId;
  final String status;
  final double progress;
  final String stage;
  final String message;

  JobProgressEvent({
    required this.jobId,
    required this.status,
    required this.progress,
    required this.stage,
    required this.message,
  });

  factory JobProgressEvent.fromJson(Map<String, dynamic> json) =>
      JobProgressEvent(
        jobId: (json['job_id'] ?? '').toString(),
        status: (json['status'] ?? 'QUEUED').toString(),
        progress: (json['progress'] as num?)?.toDouble() ?? 0.0,
        stage: (json['stage'] ?? '').toString(),
        message: (json['message'] ?? '').toString(),
      );
}

class ExportItem {
  final String id;
  final String filename;
  final double fileSizeMb;
  final double? durationSec;
  final String resolution;
  final String downloadUrl;

  ExportItem({
    required this.id,
    required this.filename,
    required this.fileSizeMb,
    this.durationSec,
    required this.resolution,
    required this.downloadUrl,
  });

  factory ExportItem.fromJson(Map<String, dynamic> json) => ExportItem(
        id: (json['id'] ?? '').toString(),
        filename: (json['filename'] ?? '').toString(),
        fileSizeMb: (json['fileSizeMb'] as num?)?.toDouble() ?? 0.0,
        durationSec: (json['durationSec'] as num?)?.toDouble(),
        resolution: (json['resolution'] ?? '1080x1920').toString(),
        downloadUrl: (json['downloadUrl'] ?? '').toString(),
      );
}

