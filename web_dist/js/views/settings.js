/**
 * NiceClip Studio v4.4 - Settings View Module
 * File: web_dist/js/views/settings.js
 */

import { CONTENT_PRESETS, DEFAULT_CONFIG } from '../config.js';
import { $, esc, icon } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';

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
      <span class="muted settings-toolbar-desc">Configurações persistidas em PostgreSQL (<code class="mono">system_config</code>) e aplicadas imediatamente aos microsserviços.</span>
      <div class="settings-toolbar-actions">
        <button type="button" class="btn btn-sm" id="openHwSettingsBtn">
          ${icon('sliders', 14)}<span>Hardware rápido</span>
        </button>
        <button type="button" class="btn btn-sm" id="openOnboardingBtn">
          ${icon('bolt', 14)}<span>Assistente inicial</span>
        </button>
        <button type="button" class="btn btn-primary" id="cfgSaveBtn">
          ${icon('save', 15)}<span>Salvar configurações</span>
        </button>
      </div>
    </div>

    <div class="settings-grid">
      <div class="panel">
        <div class="panel-head">
          <h2>Transcrição neural (Faster-Whisper)</h2>
          <span class="sub">py-niceclip-ai</span>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Modelo Faster-Whisper</span>
            <select class="input" id="cfgWhisperModel">
              ${[
                ['tiny', 'tiny (Ultra rápido)'],
                ['base', 'base (Equilibrado · Padrão)'],
                ['small', 'small (Alta precisão)'],
                ['medium', 'medium (Qualidade máxima)'],
                ['large-v3', 'large-v3 (Precisão estúdio)'],
                ['large-v3-turbo', 'large-v3-turbo (Rápido GPU)'],
              ].map(([m, label]) => `<option value="${m}" ${(whisper.default_model || 'base') === m ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>

          <label class="field">
            <span>Dispositivo (GPU / CPU)</span>
            <select class="input" id="cfgWhisperDevice">
              ${[
                ['auto', 'Automático (CUDA se disponível)'],
                ['cuda', 'GPU NVIDIA (CUDA float16)'],
                ['cpu', 'Processador (CPU int8)'],
              ].map(([k, l]) => `<option value="${k}" ${(whisper.device_preference || 'auto') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>

        <label class="field">
          <span>Idioma padrão</span>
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
          <span>Modo rápido sem Whisper (apenas energia de áudio)</span>
          <input type="checkbox" id="cfgFastAi" ${ingest.fast_ai_mode ? 'checked' : ''} />
        </label>

        <div class="inline-row">
          <button type="button" class="btn btn-sm" id="cfgPreloadWhisperBtn">
            ${icon('down', 14)}<span>Verificar / pré-baixar modelo Whisper</span>
          </button>
        </div>
        <div id="whisperPreloadBox" class="diag-inline-box" hidden></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Diretor semântico &amp; copy (LLM)</h2>
          <span class="sub">go-niceclip-curator</span>
        </div>

        <label class="field">
          <span>Provedor ativo</span>
          <select class="input" id="cfgLlmProvider">
            ${[
              ['gemini', 'Google Gemini (Nuvem · Recomendado)'],
              ['groq', 'Groq Cloud — Llama 3.3 70B'],
              ['openai', 'OpenAI — GPT-4o Mini'],
              ['ollama', 'Ollama Local'],
              ['offline', 'Modo Offline (Heurística local)'],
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
                ['gemini-3.5-flash', 'Gemini 3.5 Flash (Recomendado)'],
                ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite'],
                ['gemini-flash-latest', 'Gemini Flash Latest'],
                ['gemini-flash-lite-latest', 'Gemini Flash-Lite Latest'],
                ['gemini-1.5-flash', 'Gemini 1.5 Flash'],
                ['gemini-1.5-pro', 'Gemini 1.5 Pro'],
              ].map(([k, l]) => `<option value="${k}" ${(llm.gemini_model || 'gemini-3.5-flash') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Chave Groq API</span>
            <input class="input mono" type="password" id="cfgGroqKey" autocomplete="off" placeholder="gsk_..." value="${esc(llm.groq_api_key || '')}" />
          </label>
          <label class="field">
            <span>Chave OpenAI API</span>
            <input class="input mono" type="password" id="cfgOpenaiKey" autocomplete="off" placeholder="sk-..." value="${esc(llm.openai_api_key || '')}" />
          </label>
        </div>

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
            <span>Temperatura criativa</span>
            <input class="input mono" type="number" step="0.05" min="0.0" max="1.0" id="cfgLlmTemp" value="${llm.temperature ?? 0.3}" />
          </label>
        </div>

        <div class="inline-row">
          <button type="button" class="btn btn-sm" id="cfgTestLlmBtn">
            ${icon('bolt', 14)}<span>Testar conexão LLM</span>
          </button>
          <span id="cfgTestLlmResult" class="inline-row"></span>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Ingestão de VODs (yt-dlp)</h2>
          <span class="sub">go-niceclip-ingest</span>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Resolução máxima</span>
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
            <span>Conexões paralelas (1–16)</span>
            <input class="input mono" type="number" min="1" max="16" id="cfgFragments" value="${ingest.concurrent_fragments || 8}" />
          </label>
        </div>

        <div class="field">
          <span>Cookies de autenticação (formato Netscape cookies.txt)</span>
          <textarea class="input mono" id="cfgCookiesTxt" rows="3" placeholder="# Netscape HTTP Cookie File — cole aqui para VODs restritos"></textarea>
          <div class="inline-row">
            <button type="button" class="btn btn-sm" id="cfgSaveCookiesBtn">Salvar cookies.txt no volume</button>
            ${c.youtube_cookies_path ? `<span class="badge-status badge-success">Ativo (${esc(c.youtube_cookies_path)})</span>` : ''}
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Curadoria ViralScorer &amp; Render 9:16</h2>
          <span class="sub">curator + render</span>
        </div>

        <label class="field">
          <span>Perfil inteligente de conteúdo</span>
          <select class="input" id="cfgContentMode">
            ${Object.entries(CONTENT_PRESETS).map(([k, p]) => `<option value="${k}" ${(curator.content_mode || 'gaming_action') === k ? 'selected' : ''}>${p.label} — ${p.desc}</option>`).join('')}
          </select>
        </label>

        <div class="range-row">
          <label class="field">
            <span>Nota mínima Tier S</span>
            <input class="input mono" type="number" id="cfgTierS" value="${curator.tier_s_threshold ?? 76}" />
          </label>
          <label class="field">
            <span>Nota mínima Tier A</span>
            <input class="input mono" type="number" id="cfgTierA" value="${curator.tier_a_threshold ?? 55}" />
          </label>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Duração mín. corte (s)</span>
            <input class="input mono" type="number" id="cfgMinDur" value="${curator.min_clip_duration || 18}" />
          </label>
          <label class="field">
            <span>Duração máx. corte (s)</span>
            <input class="input mono" type="number" id="cfgMaxDur" value="${curator.max_clip_duration || 42}" />
          </label>
        </div>

        <div class="range-row">
          <label class="field">
            <span>Máx. cortes por VOD</span>
            <input class="input mono" type="number" id="cfgMaxClips" value="${curator.max_clips ?? 10}" />
          </label>
          <div class="field">
            <span>Cor destaque karaokê</span>
            <div class="color-row">
              <input type="color" id="cfgHiColor" class="color-swatch-input" value="${studio.default_highlight_color || '#FFE600'}" aria-label="Selecionar cor destaque" />
              <input class="input mono" id="cfgHiColorHex" value="${studio.default_highlight_color || '#FFE600'}" maxlength="7" placeholder="#FFE600" aria-label="Código hexadecimal da cor" />
            </div>
          </div>
        </div>

        <label class="switch">
          <span>Detectar Facecam automaticamente com OpenCV</span>
          <input type="checkbox" id="cfgDetectFc" ${studio.detect_facecam_default !== false ? 'checked' : ''} />
        </label>
      </div>
    </div>
  `;

  attachSettingsEvents(c);
}

function attachSettingsEvents(currentConfig) {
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

  const hiColorEl = $('#cfgHiColor');
  const hiColorHexEl = $('#cfgHiColorHex');
  if (hiColorEl && hiColorHexEl) {
    hiColorEl.oninput = () => { hiColorHexEl.value = hiColorEl.value.toUpperCase(); };
    hiColorHexEl.oninput = () => {
      const val = hiColorHexEl.value.trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(val)) hiColorEl.value = val;
    };
  }

  $('#cfgGeminiKey')?.addEventListener('input', (e) => {
    if (e.target.value.trim() && $('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'gemini';
  });
  $('#cfgGroqKey')?.addEventListener('input', (e) => {
    if (e.target.value.trim() && $('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'groq';
  });
  $('#cfgOpenaiKey')?.addEventListener('input', (e) => {
    if (e.target.value.trim() && $('#cfgLlmProvider')) $('#cfgLlmProvider').value = 'openai';
  });

  const preloadBtn = $('#cfgPreloadWhisperBtn');
  if (preloadBtn) {
    preloadBtn.onclick = () => {
      const model = $('#cfgWhisperModel')?.value || 'base';
      const device = $('#cfgWhisperDevice')?.value || 'auto';
      triggerWhisperPreload(model, device);
    };
  }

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

  const saveCookiesBtn = $('#cfgSaveCookiesBtn');
  if (saveCookiesBtn) {
    saveCookiesBtn.onclick = async () => {
      const content = $('#cfgCookiesTxt')?.value.trim();
      if (!content) {
        toast.err('Cookies vazios', 'Cole o conteúdo do arquivo cookies.txt primeiro.');
        return;
      }
      if (!content.startsWith('# Netscape')) {
        toast.warn('Aviso de formato', 'Formato esperado: "# Netscape HTTP Cookie File". Salvando mesmo assim…');
      }

      try {
        saveCookiesBtn.disabled = true;
        saveCookiesBtn.textContent = 'Armazenando cookies…';
        const r = await api('/api/system/cookies', { method: 'POST', body: { content } });
        toast.ok('cookies.txt salvo', r.message || 'Arquivo armazenado no volume.');
        const updated = await api('/api/config');
        if (updated) setState({ config: updated });
        renderSettings();
      } catch (err) {
        toast.err('Erro ao salvar cookies', err.message);
      } finally {
        saveCookiesBtn.disabled = false;
        saveCookiesBtn.textContent = 'Salvar cookies.txt no volume';
      }
    };
  }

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
        saveBtn.textContent = 'Salvando…';
        await api('/api/config', { method: 'POST', body: nextCfg });
        setState({ config: nextCfg });

        if ($('#urlContentMode')) {
          $('#urlContentMode').value = nextCfg.curator.content_mode;
        }

        toast.ok('Configurações salvas', 'Aplicadas imediatamente aos microsserviços.');
      } catch (err) {
        toast.err('Erro ao salvar configurações', err.message);
      } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = `${icon('save', 15)}<span>Salvar configurações</span>`;
      }
    };
  }
}

async function triggerWhisperPreload(model, device) {
  const box = $('#whisperPreloadBox');
  if (box) {
    box.hidden = false;
    box.innerHTML = `
      <div class="muted">Enfileirando verificação/download do Faster-Whisper (<span class="mono">${esc(model)}</span>)…</div>
      <progress aria-label="Progresso de download Whisper"></progress>
    `;
  }
  try {
    await api('/api/system/whisper/preload', { method: 'POST', body: { model, device } });
    toast.info('Download Whisper iniciado', `Modelo '${model}' em preparação no worker IA.`);
  } catch (err) {
    toast.err('Falha ao iniciar download Whisper', err.message);
  }
}

async function testLlmWithLatency(llmReq, btn, resultSel) {
  const el = $(resultSel);
  if (btn) btn.disabled = true;
  if (el) {
    el.innerHTML = '<span class="muted"><i class="dot busy"></i> Testando conexão…</span>';
  }

  const t0 = performance.now();
  try {
    const res = await api('/api/system/test-llm', { method: 'POST', body: llmReq });
    const elapsedClient = Math.round(performance.now() - t0);
    const latency = res && typeof res.latency_ms === 'number' ? Math.round(res.latency_ms) : elapsedClient;

    if (el) {
      if (res && res.success) {
        el.innerHTML = `
          <span class="badge-status badge-success">OK (${latency}ms)</span>
          <span class="muted">${esc(res.message || 'Conexão ativa')}</span>
        `;
        toast.ok('Conexão LLM ativa', `Latência: ${latency}ms`);
      } else {
        const msg = (res && res.message) || 'Falha desconhecida na API';
        el.innerHTML = `<span class="badge-status badge-error">${esc(msg)}</span>`;
        toast.err('Falha no teste LLM', msg);
      }
    }
  } catch (err) {
    const elapsedClient = Math.round(performance.now() - t0);
    if (el) {
      el.innerHTML = `<span class="badge-status badge-error">${esc(err.message || 'Falha')} (${elapsedClient}ms)</span>`;
    }
    toast.err('Falha na conexão LLM', err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

export function initSettings() {}
