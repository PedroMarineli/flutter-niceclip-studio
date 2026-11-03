/**
 * NiceClip Studio v4.2 - Configuration & Presets
 * Native Browser ES Module
 */

// API and WebSocket Base URLs
export const API =
  (typeof localStorage !== 'undefined' && localStorage.getItem('niceclip.api')) ||
  `http://${(typeof location !== 'undefined' && location.hostname) || 'localhost'}:8000`;

export const WS_URL = API.replace(/^http/, 'ws') + '/api/ws/events';

// Default System Configuration (matches backend models.SystemConfig)
export const DEFAULT_CONFIG = {
  onboarding_completed: false,
  llm: {
    provider: 'gemini',
    ollama_url: 'http://localhost:11434',
    ollama_model: 'qwen2.5:7b',
    gemini_api_key: '',
    gemini_model: 'gemini-3.5-flash',
    groq_api_key: '',
    openai_api_key: '',
    temperature: 0.3,
    default_hashtags: ['#gaming', '#clutch', '#streamer', '#twitch', '#shorts'],
  },
  whisper: {
    default_model: 'base',
    device_preference: 'auto',
    language: 'pt',
    vad_filter: true,
    vad_threshold: 0.35,
    initial_prompt:
      'Transcrição em português do Brasil de gameplay, live stream, jogos e termos gamers: clutch, kill, capa, rusha, dropa, GG.',
  },
  ingest: {
    max_resolution: '1080p',
    concurrent_fragments: 8,
    live_chunk_duration_sec: 180,
    fast_ai_mode: false,
  },
  curator: {
    min_clip_duration: 18,
    max_clip_duration: 42,
    max_clips: 10,
    step_s: 3,
    min_clip_gap_s: 15,
    max_overlap_ratio: 0.15,
    content_mode: 'gaming_action',
    tier_s_threshold: 76,
    tier_a_threshold: 55,
    hook_bonus_enabled: true,
    rms_bonus_enabled: true,
  },
  studio: {
    detect_facecam_default: true,
    use_blur_bg_default: true,
    default_caption_font: 'Montserrat',
    default_caption_color: '#FFFFFF',
    default_highlight_color: '#FFE600',
    default_stroke_color: '#000000',
    default_stroke_width: 8,
    default_facecam_border_color: '#00E5FF',
    default_facecam_border_thickness: 0,
    default_facecam_circular: false,
    default_words_per_block: 2,
    default_animation_type: 'pop-in',
    default_caption_position_y: 72,
    audio_normalize_default: true,
    preferred_encoder: 'auto',
  },
};

// Content Processing Presets
export const CONTENT_PRESETS = {
  gaming_action: {
    label: '🎮 Gameplay',
    minDur: 18,
    maxDur: 42,
    tierS: 76,
    tierA: 55,
    desc: 'Ação rápida, clutches e reações intensas (18s–42s).',
  },
  just_chatting: {
    label: '💬 React / IRL',
    minDur: 25,
    maxDur: 55,
    tierS: 72,
    tierA: 52,
    desc: 'Bate-papo, reações faciais e humor (25s–55s).',
  },
  podcast: {
    label: '🎙️ Podcast',
    minDur: 35,
    maxDur: 65,
    tierS: 70,
    tierA: 50,
    desc: 'Diálogos, entrevistas e debates (35s–65s).',
  },
  fast_shorts: {
    label: '⚡ Cortes Rápidos',
    minDur: 12,
    maxDur: 28,
    tierS: 78,
    tierA: 58,
    desc: 'Punchlines curtas e momentos virais (12s–28s).',
  },
};

// Studio Karaoke Subtitle Style Presets
export const SUBTITLE_PRESETS = {
  mrbeast: {
    fontFamily: 'Montserrat',
    fontSize: 84,
    primaryColor: '#FFFFFF',
    highlightColor: '#FFE600',
    strokeWidth: 10,
  },
  neon: {
    fontFamily: 'Poppins',
    fontSize: 76,
    primaryColor: '#00FFCC',
    highlightColor: '#FF007F',
    strokeWidth: 6,
  },
  clean: {
    fontFamily: 'Inter',
    fontSize: 68,
    primaryColor: '#FFFFFF',
    highlightColor: '#38BDF8',
    strokeWidth: 4,
  },
  bold: {
    fontFamily: 'Impact',
    fontSize: 80,
    primaryColor: '#FACC15',
    highlightColor: '#EF4444',
    strokeWidth: 8,
  },
};

// Studio Facecam Framing Presets (normalized 0.0 - 1.0 coords and pixel fallbacks)
export const FACECAM_PRESETS = {
  top_left: { x: 40, y: 40, width: 480, height: 360 },
  top_right: { x: 1400, y: 40, width: 480, height: 360 },
  split_top: { x: 0, y: 0, width: 1920, height: 640 },
  tl: { x: 0.02, y: 0.02, width: 0.26, height: 0.30 },
  tr: { x: 0.72, y: 0.02, width: 0.26, height: 0.30 },
  bl: { x: 0.02, y: 0.68, width: 0.26, height: 0.30 },
  br: { x: 0.72, y: 0.68, width: 0.26, height: 0.30 },
};

// View Titles and Subtitles
export const VIEW_META = {
  overview: ['Painel ao vivo', 'Acompanhe cada etapa do pipeline em tempo real'],
  library: ['Biblioteca', 'Todas as lives processadas e seus cortes'],
  studio: ['Estúdio 9:16', 'Enquadre a Facecam, ajuste legendas e exporte em 1080×1920'],
  exports: ['Exportações', 'Vídeos MP4 9:16 prontos para publicar'],
  settings: ['Configurações', 'Gerencie IA Whisper, Provedor LLM, Ingestão yt-dlp, Pesos e Estilo (sem precisar de .env)'],
  system: ['Sistema', 'Saúde dos microsserviços, filas e hardware'],
};

// Guided 4-Step Stepper Mapping
export const STEP_MAP = {
  overview: 1,
  library: 2,
  studio: 3,
  exports: 4,
};

// Pipeline Creation Flow Nodes
export const NODES = [
  { id: 'gateway', name: 'Recepção', tech: 'Validação do link ou arquivo', queue: null, color: '#a78bfa', icon: 'bolt' },
  { id: 'ingest', name: 'Download', tech: 'Obtenção do vídeo e áudio em alta', queue: 'ingest', color: '#22d3ee', icon: 'down' },
  { id: 'ai', name: 'Transcrição & IA', tech: 'Legendas automáticas e Facecam', queue: 'ai', color: '#f472b6', icon: 'brain' },
  { id: 'curator', name: 'Melhores Momentos', tech: 'Seleção dos trechos virais', queue: 'curate', color: '#fcd34d', icon: 'star' },
  { id: 'render', name: 'Edição 9:16', tech: 'Corte vertical e renderização', queue: 'render', color: '#34d399', icon: 'film' },
];

export const STEP_LABELS = ['Recepção', 'Download', 'Transcrição', 'Melhores Momentos', 'Pronto'];

export const STATUS_STAGE = {
  QUEUED: 0,
  DOWNLOADING: 1,
  TRANSCRIBING: 2,
  ANALYZING: 2,
  SCORING: 3,
  COMPLETED: 4,
};

// Event Feed Category Badges & Colors
export const FEED_TAGS = {
  sys: ['SISTEMA', 'rgb(139 92 246 / .18)', '#c4b5fd'],
  QUEUED: ['NA FILA', 'rgb(167 139 250 / .18)', '#c4b5fd'],
  DOWNLOADING: ['DOWNLOAD', 'rgb(34 211 238 / .15)', '#67e8f9'],
  TRANSCRIBING: ['LEGENDAS', 'rgb(244 114 182 / .15)', '#f9a8d4'],
  ANALYZING: ['ANÁLISE', 'rgb(244 114 182 / .15)', '#f9a8d4'],
  SCORING: ['SELEÇÃO', 'rgb(252 211 77 / .15)', '#fde68a'],
  COMPLETED: ['PRONTO', 'rgb(52 211 153 / .15)', '#6ee7b7'],
  FAILED: ['ERRO', 'rgb(248 113 113 / .15)', '#fca5a5'],
  err: ['ERRO', 'rgb(248 113 113 / .15)', '#fca5a5'],
  render: ['EDIÇÃO', 'rgb(52 211 153 / .15)', '#6ee7b7'],
  upload: ['ENVIO', 'rgb(34 211 238 / .15)', '#67e8f9'],
};

// Feather/Lucide SVG Icons Dictionary
export const ICONS = {
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  brain: '<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24A2.5 2.5 0 0 1 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24A2.5 2.5 0 0 0 14.5 2Z"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  film: '<rect x="2" y="2" width="20" height="20" rx="2.5"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
  loop: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
};
