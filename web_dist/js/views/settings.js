/**
 * =====================================================================
 * NiceClip Studio v4.2 - Settings View Module (ES Module)
 * File: web_dist/js/views/settings.js
 * 
 * Provides complete, persisted configuration forms for Faster-Whisper,
 * LLM copywriters (with latency measurement), yt-dlp resolution/cookies,
 * and ViralScorer duration/tier thresholds.
 * All settings are stored in PostgreSQL (system_config) and broadcast
 * immediately to backend microservices.
 * =====================================================================
 */

import { CONTENT_PRESETS, DEFAULT_CONFIG } from '../config.js';
import { $, esc, icon } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';

/**
 * Renders the Settings view with persisted configuration forms.
 */
export function renderSettings() {
  const root = $('#settingsRoot');
  if (!root) return;

  const state = getState();
  const c = state.config || DEFAULT_CONFIG;
  const whisper = c.whisper || DEFAULT_CONFIG.whisper;
  const llm = c.llm || DEFAULT_CONFIG.llm;
  const ingest = c.ingest || DEFAULT_CONFIG.ingest;
  const curator = c.curator || DEFAULT_CONFIG.curator;
  const studio = c.studio || DEFAULT_CONFIG.studio;

  root.innerHTML = `
    <div class="toolbar settings-toolbar">
      <span class="muted settings-toolbar-desc">Todas as configurações são salvas no PostgreSQL (<code>system_config</code>) e aplicadas imediatamente aos workers sem reiniciar containers.</span>
      <div class="settings-toolbar-actions">
        <button class="btn btn-sm btn-ghost" id="openHwSettingsBtn" title="Configurações de Hardware & IA">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>Hardware & IA</span>
        </button>
        <button class="btn btn-sm btn-ghost" id="openOnboardingBtn" title="Abrir Assistente de Setup Inicial">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
          </svg>
          <span>Setup Wizard</span>
        </button>
        <button class="btn btn-primary" id="cfgSaveBtn">
          ${icon('save', 16)}Salvar Configurações
        </button>
      </div>
    </div>

    <div class="settings-grid">
      <!-- ============================================================== -->
      <!-- 1. Whisper & Transcrição Neural (py-niceclip-ai) -->
      <!-- ============================================================== -->
      <div class="card">
        <div class="card-head">
          <h2>1. Transcrição de Áudio & Timestamps (Faster-Whisper)</h2>
          <span class="sub">py-niceclip-ai · GPU/CPU</span>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Modelo Faster-Whisper</span>
            <select class="input" id="cfgWhisperModel">
              ${[
                ['tiny', 'tiny (Ultra rápido · Menor precisão)'],
                ['base', 'base (Equilibrado · Padrão)'],
                ['small', 'small (Alta precisão)'],
                ['medium', 'medium (Qualidade máxima)'],
                ['large-v3', 'large-v3 (Precisão estúdio)'],
                ['large-v3-turbo', 'large-v3-turbo (Rápido e recente)'],
              ].map(([m, label]) => `<option value="${m}" ${(whisper.default_model || 'base') === m ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>

          <label class="field">
            <span>Dispositivo (Hardware Acceleration)</span>
            <select class="input" id="cfgWhisperDevice">
              ${[
                ['auto', 'Automático (CUDA se disponível)'],
                ['cuda', 'GPU NVIDIA (CUDA float16)'],
                ['cpu', 'Processador (CPU int8 quantizado)'],
              ].map(([k, l]) => `<option value="${k}" ${(whisper.device_preference || 'auto') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>

        <label class="field">
          <span>Idioma padrão das lives</span>
          <select class="input" id="cfgWhisperLang">
            ${[
              ['pt', 'Português (Brasil · pt)'],
              ['en', 'Inglês (en)'],
              ['es', 'Espanhol (es)'],
              ['auto', 'Detectar automaticamente'],
            ].map(([k, l]) => `<option value="${k}" ${(whisper.language || 'pt') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>

        <label class="switch">
          <span>Modo Rápido sem Whisper (apenas energia de áudio — não recomendado)</span>
          <input type="checkbox" id="cfgFastAi" ${ingest.fast_ai_mode ? 'checked' : ''} />
        </label>

        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-sm" id="cfgPreloadWhisperBtn">
            ${icon('down', 14)}Baixar / Verificar Modelo Whisper no Volume
          </button>
        </div>
        <div id="whisperPreloadBox" hidden style="display:grid;gap:6px"></div>
      </div>

      <!-- ============================================================== -->
      <!-- 2. Provedor de IA Copywriter & Diretor Semântico (go-niceclip-curator) -->
      <!-- ============================================================== -->
      <div class="card">
        <div class="card-head">
          <h2>2. Direção de Cortes, Curadoria Semântica & Copy (LLM)</h2>
          <span class="sub">go-niceclip-curator · Gemini / Groq / Ollama</span>
        </div>

        <label class="field">
          <span>Provedor ativo</span>
          <select class="input" id="cfgLlmProvider">
            ${[
              ['gemini', 'Google Gemini (Nuvem · Recomendado)'],
              ['groq', 'Groq Cloud — Llama 3.3 70B (Ultra-rápido)'],
              ['openai', 'OpenAI — GPT-4o Mini'],
              ['ollama', 'Ollama Local (Sem custo de API)'],
              ['offline', 'Modo Offline (Heurística sem chave)'],
            ].map(([k, l]) => `<option value="${k}" ${(llm.provider || 'gemini') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>

        <div class="range-row">
          <label class="field">
            <span>Chave Gemini API</span>
            <input class="input mono" type="password" id="cfgGeminiKey" autocomplete="off" placeholder="AIzaSy..." value="${esc(llm.gemini_api_key || '')}" />
          </label>
          <label class="field">
            <span>Modelo Gemini</span>
            <select class="input" id="cfgGeminiModel">
              ${[
                ['gemini-3.5-flash', 'Gemini 3.5 Flash (Recomendado · Free Tier)'],
                ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite (Ultra Rápido · Free Tier)'],
                ['gemini-flash-latest', 'Gemini Flash Latest (Última versão)'],
                ['gemini-flash-lite-latest', 'Gemini Flash-Lite Latest (Econômico)'],
                ['gemini-1.5-flash', 'Gemini 1.5 Flash (Legado Estável)'],
                ['gemini-1.5-pro', 'Gemini 1.5 Pro (Mais Criativo)'],
              ].map(([k, l]) => `<option value="${k}" ${(llm.gemini_model || 'gemini-3.5-flash') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>

        <label class="field">
          <span>Chave Groq API</span>
          <input class="input mono" type="password" id="cfgGroqKey" autocomplete="off" placeholder="gsk_..." value="${esc(llm.groq_api_key || '')}" />
        </label>

        <label class="field">
          <span>Chave OpenAI API</span>
          <input class="input mono" type="password" id="cfgOpenaiKey" autocomplete="off" placeholder="sk-..." value="${esc(llm.openai_api_key || '')}" />
        </label>

        <div class="range-row">
          <label class="field">
            <span>Ollama URL</span>
            <input class="input mono" id="cfgOllamaUrl" value="${esc(llm.ollama_url || 'http://localhost:11434')}" />
          </label>
          <label class="field">
            <span>Modelo Ollama</span>
            <input class="input mono" id="cfgOllamaModel" value="${esc(llm.ollama_model || 'qwen2.5:7b')}" />
          </label>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Temperatura Criativa (${llm.temperature ?? 0.3})</span>
            <input class="input mono" type="number" step="0.05" min="0.0" max="1.0" id="cfgLlmTemp" value="${llm.temperature ?? 0.3}" />
          </label>
        </div>

        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-sm" id="cfgTestLlmBtn">
            ${icon('bolt', 14)}Testar Conexão LLM
          </button>
          <span id="cfgTestLlmResult" style="font-size:12.5px;display:inline-flex;align-items:center;gap:6px"></span>
        </div>
      </div>

      <!-- ============================================================== -->
      <!-- 3. Ingestão de Vídeo & Captura de Lives (go-niceclip-ingest) -->
      <!-- ============================================================== -->
      <div class="card">
        <div class="card-head">
          <h2>3. Ingestão de Vídeo & Captura de Lives (yt-dlp)</h2>
          <span class="sub">go-niceclip-ingest · YouTube & Twitch</span>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Resolução Máxima</span>
            <select class="input" id="cfgMaxRes">
              ${[
                ['720p', '720p HD'],
                ['1080p', '1080p Full HD (Recomendado)'],
                ['1440p', '1440p 2K'],
                ['2160p', '2160p 4K'],
              ].map(([k, l]) => `<option value="${k}" ${(ingest.max_resolution || '1080p') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>

          <label class="field">
            <span>Conexões Paralelas (Fragments 1–16)</span>
            <input class="input mono" type="number" min="1" max="16" id="cfgFragments" value="${ingest.concurrent_fragments || 8}" />
          </label>
        </div>

        <div class="field">
          <span>Cookies de Autenticação YouTube / Twitch (formato Netscape cookies.txt)</span>
          <textarea class="input mono" id="cfgCookiesTxt" rows="3" placeholder="# Netscape HTTP Cookie File — cole aqui para evitar bloqueios 403 em lives restritas"></textarea>
          <div style="display:flex;gap:8px;margin-top:4px;align-items:center;flex-wrap:wrap">
            <button class="btn btn-sm" id="cfgSaveCookiesBtn">Salvar cookies.txt no volume compartilhado</button>
            ${c.youtube_cookies_path ? `<span style="font-size:11.5px;color:var(--green)">✓ Ativo (${esc(c.youtube_cookies_path)})</span>` : ''}
          </div>
        </div>
      </div>

      <!-- ============================================================== -->
      <!-- 4. Curadoria IA, ViralScorer & Duração de Cortes -->
      <!-- ============================================================== -->
      <div class="card">
        <div class="card-head">
          <h2>4. ViralScorer Multimodal, Facecam & Legendas (Render)</h2>
          <span class="sub">go-niceclip-curator + go-niceclip-render</span>
        </div>

        <label class="field">
          <span>Perfil Inteligente de Conteúdo (Preenche pesos e durações automaticamente)</span>
          <select class="input" id="cfgContentMode">
            ${Object.entries(CONTENT_PRESETS).map(([k, p]) => `<option value="${k}" ${(curator.content_mode || 'gaming_action') === k ? 'selected' : ''}>${p.label} — ${p.desc}</option>`).join('')}
          </select>
        </label>

        <div class="range-row">
          <label class="field">
            <span>Nota Mínima Tier S</span>
            <input class="input mono" type="number" id="cfgTierS" value="${curator.tier_s_threshold ?? 76}" />
          </label>
          <label class="field">
            <span>Nota Mínima Tier A</span>
            <input class="input mono" type="number" id="cfgTierA" value="${curator.tier_a_threshold ?? 55}" />
          </label>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Duração Mín. Corte (s)</span>
            <input class="input mono" type="number" id="cfgMinDur" value="${curator.min_clip_duration || 18}" />
          </label>
          <label class="field">
            <span>Duração Máx. Corte (s)</span>
            <input class="input mono" type="number" id="cfgMaxDur" value="${curator.max_clip_duration || 42}" />
          </label>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Máx. Cortes por Bloco/Live</span>
            <input class="input mono" type="number" id="cfgMaxClips" value="${curator.max_clips ?? 10}" />
          </label>
          <div class="field">
            <span>Cor Destaque Karaokê</span>
            <div style="display:flex;gap:10px;align-items:center">
              <input type="color" id="cfgHiColor" value="${studio.default_highlight_color || '#FFE600'}" style="width:48px;height:42px;padding:2px;border-radius:var(--radius-xs);border:1px solid var(--border-medium);background:var(--bg-2);cursor:pointer;flex-shrink:0" />
              <input class="input mono" id="cfgHiColorHex" value="${studio.default_highlight_color || '#FFE600'}" maxlength="7" placeholder="#FFE600" />
            </div>
          </div>
        </div>

        <label class="switch">
          <span>Detectar Facecam (Frontal + Perfil) e Reação Física com OpenCV</span>
          <input type="checkbox" id="cfgDetectFc" ${studio.detect_facecam_default !== false ? 'checked' : ''} />
        </label>
      </div>
    </div>
  `;

  // Attach interactive listeners
  attachSettingsEvents(c);
}

/**
 * Attaches event listeners for all settings form elements.
 * @param {Object} currentConfig Current configuration object
 */
function attachSettingsEvents(currentConfig) {
  // Preset selector auto-fill
  const contentModeEl = $('#cfgContentMode');
  if (contentModeEl) {
    contentModeEl.onchange = (e) => {
      const p = CONTENT_PRESETS[e.target.value];
      if (p) {
        if ($('#cfgMinDur')) $('#cfgMinDur').value = p.minDur;
        if ($('#cfgMaxDur')) $('#cfgMaxDur').value = p.maxDur;
        if ($('#cfgTierS')) $('#cfgTierS').value = p.tierS;
        if ($('#cfgTierA')) $('#cfgTierA').value = p.tierA;
        toast.info(`Perfil aplicado: ${p.label}`, p.desc);
      }
    };
  }

  // Synchronize color picker and hex input
  const hiColorEl = $('#cfgHiColor');
  const hiColorHexEl = $('#cfgHiColorHex');
  if (hiColorEl && hiColorHexEl) {
    hiColorEl.oninput = () => { hiColorHexEl.value = hiColorEl.value.toUpperCase(); };
    hiColorHexEl.oninput = () => {
      const val = hiColorHexEl.value.trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
        hiColorEl.value = val;
      }
    };
  }

  // Automatic provider switching when typing respective API key
  $('#cfgGeminiKey')?.addEventListener('input', (e) => {
    if (e.target.value.trim() && $('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'gemini';
  });
  $('#cfgGroqKey')?.addEventListener('input', (e) => {
    if (e.target.value.trim() && $('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'groq';
  });
  $('#cfgOpenaiKey')?.addEventListener('input', (e) => {
    if (e.target.value.trim() && $('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'openai';
  });

  // Whisper model preload button
  const preloadBtn = $('#cfgPreloadWhisperBtn');
  if (preloadBtn) {
    preloadBtn.onclick = () => {
      const model = $('#cfgWhisperModel')?.value || 'base';
      const device = $('#cfgWhisperDevice')?.value || 'auto';
      triggerWhisperPreload(model, device);
    };
  }

  // LLM Connection Test button with precise latency measurement
  const testLlmBtn = $('#cfgTestLlmBtn');
  if (testLlmBtn) {
    testLlmBtn.onclick = async () => {
      const keyMap = {
        gemini: $('#cfgGeminiKey')?.value.trim() || '',
        groq: $('#cfgGroqKey')?.value.trim() || '',
        openai: $('#cfgOpenaiKey')?.value.trim() || '',
      };

      let prov = $('#cfgLlmProvider')?.value || 'gemini';
      if (prov === 'ollama') {
        if (keyMap.gemini) { prov = 'gemini'; if ($('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'gemini'; }
        else if (keyMap.groq) { prov = 'groq'; if ($('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'groq'; }
        else if (keyMap.openai) { prov = 'openai'; if ($('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'openai'; }
      }

      await testLlmWithLatency({
        provider: prov,
        model: prov === 'gemini' ? ($('#cfgGeminiModel')?.value || 'gemini-3.5-flash') : undefined,
        api_key: keyMap[prov] || '',
        gemini_api_key: keyMap.gemini,
        groq_api_key: keyMap.groq,
        openai_api_key: keyMap.openai,
        ollama_url: $('#cfgOllamaUrl')?.value.trim() || 'http://localhost:11434',
        ollama_model: $('#cfgOllamaModel')?.value.trim() || 'qwen2.5:7b',
      }, testLlmBtn, '#cfgTestLlmResult');
    };
  }

  // Save cookies.txt button
  const saveCookiesBtn = $('#cfgSaveCookiesBtn');
  if (saveCookiesBtn) {
    saveCookiesBtn.onclick = async () => {
      const content = $('#cfgCookiesTxt')?.value.trim();
      if (!content) {
        toast.err('Cookies vazios', 'Cole o conteúdo do arquivo cookies.txt primeiro.');
        return;
      }
      if (!content.startsWith('# Netscape')) {
        toast.warn('Aviso de formato', 'O arquivo normalmente deve começar com "# Netscape HTTP Cookie File". Salvando mesmo assim…');
      }

      try {
        saveCookiesBtn.disabled = true;
        saveCookiesBtn.textContent = 'Armazenando cookies…';
        const r = await api('/api/system/cookies', { method: 'POST', body: { content } });
        toast.ok('cookies.txt salvo!', r.message || 'Arquivo armazenado no volume compartilhado.');
        const updated = await api('/api/config');
        if (updated) setState({ config: updated });
        renderSettings();
      } catch (err) {
        toast.err('Erro ao salvar cookies', err.message);
      } finally {
        saveCookiesBtn.disabled = false;
        saveCookiesBtn.textContent = 'Salvar cookies.txt no volume compartilhado';
      }
    };
  }

  // Master Save Configuration button
  const saveBtn = $('#cfgSaveBtn');
  if (saveBtn) {
    saveBtn.onclick = async () => {
      const gKey = $('#cfgGeminiKey')?.value.trim() || '';
      const grKey = $('#cfgGroqKey')?.value.trim() || '';
      const oaKey = $('#cfgOpenaiKey')?.value.trim() || '';

      const rawTemp = parseFloat($('#cfgLlmTemp')?.value);
      const clampedTemp = isNaN(rawTemp) ? 0.3 : Math.max(0.0, Math.min(1.0, rawTemp));

      const rawFrags = parseInt($('#cfgFragments')?.value, 10);
      const clampedFrags = isNaN(rawFrags) ? 8 : Math.max(1, Math.min(16, rawFrags));

      const nextCfg = {
        ...currentConfig,
        onboarding_completed: true,
        whisper: {
          ...currentConfig.whisper,
          default_model: $('#cfgWhisperModel')?.value || 'base',
          language: $('#cfgWhisperLang')?.value || 'pt',
          device_preference: $('#cfgWhisperDevice')?.value || 'auto',
        },
        llm: {
          ...currentConfig.llm,
          provider: $('#cfgLlmProvider')?.value || 'gemini',
          gemini_model: $('#cfgGeminiModel')?.value || 'gemini-3.5-flash',
          gemini_api_key: gKey || null,
          groq_api_key: grKey || null,
          openai_api_key: oaKey || null,
          ollama_url: $('#cfgOllamaUrl')?.value.trim() || 'http://localhost:11434',
          ollama_model: $('#cfgOllamaModel')?.value.trim() || 'qwen2.5:7b',
          temperature: clampedTemp,
        },
        ingest: {
          ...currentConfig.ingest,
          max_resolution: $('#cfgMaxRes')?.value || '1080p',
          concurrent_fragments: clampedFrags,
          live_chunk_duration_sec: parseInt($('#cfgLiveChunk')?.value, 10) || 180,
          fast_ai_mode: Boolean($('#cfgFastAi')?.checked),
        },
        curator: {
          ...currentConfig.curator,
          content_mode: $('#cfgContentMode')?.value || 'gaming_action',
          tier_s_threshold: parseFloat($('#cfgTierS')?.value) || 76,
          tier_a_threshold: parseFloat($('#cfgTierA')?.value) || 55,
          min_clip_duration: parseFloat($('#cfgMinDur')?.value) || 18,
          max_clip_duration: parseFloat($('#cfgMaxDur')?.value) || 42,
          max_clips: parseInt($('#cfgMaxClips')?.value, 10) || 10,
        },
        studio: {
          ...currentConfig.studio,
          default_highlight_color: $('#cfgHiColorHex')?.value || $('#cfgHiColor')?.value || '#FFE600',
          detect_facecam_default: Boolean($('#cfgDetectFc')?.checked),
        },
      };

      try {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="dot busy" style="margin-right:6px"></span>Salvando…';
        await api('/api/config', { method: 'POST', body: nextCfg });
        setState({ config: nextCfg });

        if ($('#urlContentMode')) {
          $('#urlContentMode').value = nextCfg.curator.content_mode;
        }

        toast.ok('Configurações salvas!', 'Aplicadas imediatamente ao PostgreSQL e aos microsserviços.');
      } catch (err) {
        toast.err('Erro ao salvar configurações', err.message);
      } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = `${icon('save', 16)}Salvar Configurações`;
      }
    };
  }
}

/**
 * Triggers asynchronous download or model verification for Faster-Whisper.
 * 
 * @param {string} model Whisper model name
 * @param {string} device Execution device
 */
async function triggerWhisperPreload(model, device) {
  const box = $('#whisperPreloadBox');
  if (box) {
    box.hidden = false;
    box.innerHTML = `
      <div class="muted" style="font-size:12px">Enfileirando verificação/download do Faster-Whisper (${esc(model)})…</div>
      <progress aria-label="Progresso de download Whisper"></progress>
    `;
  }
  try {
    await api('/api/system/whisper/preload', { method: 'POST', body: { model, device } });
    toast.info('Download/Verificação Whisper iniciado', `Modelo '${model}' em preparação no worker IA.`);
  } catch (err) {
    toast.err('Falha ao iniciar download Whisper', err.message);
  }
}

/**
 * Tests LLM API connection and renders response badge with precise latency display.
 * 
 * @param {Object} llmReq LLM connection payload
 * @param {HTMLButtonElement} btn Test button handle
 * @param {string} resultSel Target selector for latency display badge
 */
async function testLlmWithLatency(llmReq, btn, resultSel) {
  const el = $(resultSel);
  if (btn) btn.disabled = true;
  if (el) {
    el.innerHTML = '<span class="muted" style="font-size:12px"><span class="dot busy" style="margin-right:4px"></span>Testando conexão…</span>';
  }

  const t0 = performance.now();
  try {
    const res = await api('/api/system/test-llm', { method: 'POST', body: llmReq });
    const elapsedClient = Math.round(performance.now() - t0);
    const latency = (res && typeof res.latency_ms === 'number') ? Math.round(res.latency_ms) : elapsedClient;

    if (el) {
      if (res && res.success) {
        el.innerHTML = `
          <span class="badge badge-success" style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;background:rgb(52 211 153 / .18);color:var(--green)">
            ✓ OK (${latency}ms)
          </span>
          <span style="font-size:12px;color:var(--text-1)">${esc(res.message || 'Conexão ativa!')}</span>
        `;
        toast.ok('Conexão LLM bem-sucedida', `Latência: ${latency}ms · ${res.message || 'Pronto para curadoria'}`);
      } else {
        const msg = (res && res.message) || 'Falha desconhecida na API';
        el.innerHTML = `
          <span class="badge badge-error" style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;background:rgb(248 113 113 / .18);color:var(--red)">
            ✕ ${esc(msg)}
          </span>
        `;
        toast.err('Falha no teste LLM', msg);
      }
    }
  } catch (err) {
    const elapsedClient = Math.round(performance.now() - t0);
    if (el) {
      el.innerHTML = `
        <span class="badge badge-error" style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;background:rgb(248 113 113 / .18);color:var(--red)">
          ✕ ${esc(err.message || 'Falha de conexão')} (${elapsedClient}ms)
        </span>
      `;
    }
    toast.err('Falha na conexão com LLM', err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

/**
 * Initializes settings listeners if required at boot.
 */
export function initSettings() {
  // Initial setup if needed
}
