/**
 * NiceClip Studio v4.4 - Native HTML5 Modal & Dialog Manager
 * Controls #onboardingModal and #settings-modal with top-layer transitions,
 * Esc/backdrop light-dismiss support, focus restoration, and settings persistence.
 *
 * @module ui/modal
 */

import { $, esc, icon } from '../utils.js';
import { CONTENT_PRESETS } from '../config.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from './toast.js';

/** @type {WeakMap<HTMLDialogElement, HTMLElement|null>} */
const previousFocusMap = new WeakMap();

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

function resolveDialog(dialogOrSelector) {
  if (typeof dialogOrSelector === 'string') {
    const sel = dialogOrSelector.startsWith('#') || dialogOrSelector.startsWith('.')
      ? dialogOrSelector
      : `#${dialogOrSelector}`;
    return $(sel);
  }
  return dialogOrSelector instanceof HTMLDialogElement ? dialogOrSelector : null;
}

/**
 * Opens a native HTML5 dialog element modally with backdrop.
 *
 * @param {HTMLDialogElement|string} dialogOrSelector
 * @returns {boolean}
 */
export function openModal(dialogOrSelector) {
  const dialog = resolveDialog(dialogOrSelector);
  if (!dialog || !(dialog instanceof HTMLDialogElement)) {
    return false;
  }
  if (dialog.open) return true;

  dialog.removeAttribute('data-closing');

  if (document.activeElement instanceof HTMLElement) {
    previousFocusMap.set(dialog, document.activeElement);
  }

  if (!dialog.dataset.hasModalListeners) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        closeModal(dialog);
      }
    });
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeModal(dialog);
    });
    dialog.dataset.hasModalListeners = 'true';
  }

  dialog.showModal();
  return true;
}

/**
 * Closes an open native HTML5 dialog cleanly and restores focus.
 *
 * @param {HTMLDialogElement|string} dialogOrSelector
 * @returns {Promise<boolean>}
 */
export async function closeModal(dialogOrSelector) {
  const dialog = resolveDialog(dialogOrSelector);
  if (!dialog || !(dialog instanceof HTMLDialogElement)) {
    return false;
  }

  if (dialog.open) {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (!prefersReduced && !supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations?.({ subtree: true }) || [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 260)),
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return true;
      dialog.removeAttribute('data-closing');
    }
    if (dialog.open) {
      dialog.close();
    }
  }

  const prev = previousFocusMap.get(dialog);
  if (prev && typeof prev.focus === 'function') {
    prev.focus({ preventScroll: true });
    previousFocusMap.delete(dialog);
  }

  return true;
}

/* =====================================================================
   Hardware & AI Settings Modal Controller (#settings-modal)
   ===================================================================== */
export function initSettingsModal() {
  const modal = $('#settings-modal');
  const closeBtn = $('#hwModalCloseBtn');
  const cancelBtn = $('#hwModalCancelBtn');
  const saveBtn = $('#btn-save-settings');

  document.addEventListener('click', async (e) => {
    const openBtn = e.target.closest('#openHwSettingsBtn');
    if (!openBtn || !modal) return;
    openModal(modal);
    try {
      const stateConfig = getState().config;
      const [cfg, diag] = await Promise.all([
        api('/api/config').catch(() => stateConfig),
        api('/api/system/diagnostics').catch(() => null),
      ]);

      if (cfg) {
        const modelSel = $('#whisper-model-select');
        const devSel = $('#whisper-device-select');
        const encSel = $('#encoder-select');

        if (modelSel) modelSel.value = cfg.whisper?.default_model || 'base';
        if (devSel) devSel.value = cfg.whisper?.device_preference || 'auto';
        if (encSel) encSel.value = cfg.studio?.preferred_encoder || 'auto';
      }

      const diagStatus = $('#diag-status');
      if (diag && diagStatus) {
        const gpuTxt = diag.gpu_available
          ? `${esc(diag.gpu_device_name || 'NVIDIA GPU')} (CUDA ${esc(diag.cuda_version || '12')})`
          : 'CPU (sem GPU CUDA detectada)';
        const encTxt = esc(diag.recommended_encoder || 'libx264');
        const fwTxt = diag.faster_whisper_available ? 'Ativo' : 'Fallback Heurístico';
        diagStatus.innerHTML = `<b>GPU:</b> ${gpuTxt}<br><b>Encoder recomendado:</b> <span class="mono">${encTxt}</span> · <b>Whisper:</b> ${fwTxt}`;
      }
    } catch (err) {
      console.warn('[settings-modal] load error:', err);
    }
  });

  if (closeBtn) closeBtn.onclick = () => closeModal(modal);
  if (cancelBtn) cancelBtn.onclick = () => closeModal(modal);

  if (saveBtn) {
    saveBtn.onclick = async () => {
      const whisperModel = $('#whisper-model-select')?.value || 'base';
      const whisperDevice = $('#whisper-device-select')?.value || 'auto';
      const encoder = $('#encoder-select')?.value || 'auto';
      const patch = {
        whisper: { default_model: whisperModel, device_preference: whisperDevice },
        studio: { preferred_encoder: encoder },
      };

      try {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Salvando…';
        const updated = await api('/api/config', { method: 'PATCH', body: patch });

        const currentConfig = getState().config;
        setState({
          config: {
            ...currentConfig,
            whisper: { ...currentConfig.whisper, ...(updated?.whisper || patch.whisper) },
            studio: { ...currentConfig.studio, ...(updated?.studio || patch.studio) },
          },
        });

        toast.ok('Configurações salvas', 'Hardware e IA atualizados com sucesso.');
        closeModal(modal);
      } catch (err) {
        toast.err('Erro ao salvar configurações', err.message || 'Falha na comunicação');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Salvar configurações';
      }
    };
  }
}

/* =====================================================================
   Onboarding Wizard Modal Controller (#onboardingModal)
   ===================================================================== */
let currentWizStep = 1;

export function openOnboarding(step = 1) {
  currentWizStep = Math.max(1, Math.min(4, step));
  renderOnboardingStep();
  openModal('#onboardingModal');
}

export function initOnboardingModal() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('#openOnboardingBtn')) {
      openOnboarding(1);
    }
  });
}

function renderOnboardingStep() {
  const s = currentWizStep;
  const config = getState().config || {};
  const root = $('#onboardingRoot');
  if (!root) return;

  const steps = ['Whisper & Áudio', 'Diretor LLM', 'Ingestão VOD', 'Curadoria'];

  let bodyHtml = '';
  if (s === 1) {
    bodyHtml = `
      <div>
        <h3>Transcrição neural com Faster-Whisper</h3>
        <p class="muted">Gere legendas karaokê sincronizadas palavra por palavra. Os modelos ficam em cache no volume Docker.</p>
      </div>
      <div class="range-row">
        <label class="field">
          <span>Modelo Whisper</span>
          <select class="input" id="wizWhisperModel">
            ${[['tiny', 'tiny (~75 MB · Mais rápido)'], ['base', 'base (~145 MB · Recomendado)'], ['small', 'small (~460 MB · Alta precisão)'], ['medium', 'medium (~1.5 GB)'], ['large-v3-turbo', 'large-v3-turbo (~1.6 GB · GPU)']].map(([k, l]) => `<option value="${k}" ${config.whisper?.default_model === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Dispositivo</span>
          <select class="input" id="wizWhisperDevice">
            ${[['auto', 'Auto (CUDA ou CPU int8)'], ['cpu', 'CPU (int8)'], ['cuda', 'GPU NVIDIA CUDA']].map(([k, l]) => `<option value="${k}" ${config.whisper?.device_preference === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="inline-row">
        <button type="button" class="btn btn-sm btn-primary" id="wizPreloadBtn">${icon('down', 14)}Pré-baixar modelo agora</button>
        <span class="muted">Garante modelo em cache antes do primeiro VOD.</span>
      </div>
      <div id="whisperPreloadBox" class="diag-inline-box" hidden></div>
    `;
  } else if (s === 2) {
    bodyHtml = `
      <div>
        <h3>Diretor semântico &amp; copywriting (LLM)</h3>
        <p class="muted">Refina pontos de entrada e saída (Smart Trim) e gera títulos e hashtags otimizados.</p>
      </div>
      <label class="field">
        <span>Provedor LLM</span>
        <select class="input" id="wizLlmProvider">
          ${[
            ['gemini', 'Google Gemini (Free Tier no Google AI Studio)'],
            ['groq', 'Groq Cloud — Llama 3.3 70B (Ultra-rápido)'],
            ['openai', 'OpenAI — GPT-4o Mini'],
            ['ollama', 'Ollama Local'],
            ['offline', 'Modo Offline (Heurística local sem API Key)'],
          ].map(([k, l]) => `<option value="${k}" ${config.llm?.provider === k ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </label>
      <div class="range-row">
        <label class="field">
          <span>Chave Gemini API</span>
          <input class="input mono" type="password" id="wizGeminiKey" placeholder="AIzaSy..." value="${esc(config.llm?.gemini_api_key || '')}" />
        </label>
        <label class="field">
          <span>Modelo Gemini</span>
          <select class="input" id="wizGeminiModel">
            ${[
              ['gemini-3.5-flash', 'Gemini 3.5 Flash (Recomendado)'],
              ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite'],
              ['gemini-flash-latest', 'Gemini Flash Latest'],
              ['gemini-1.5-flash', 'Gemini 1.5 Flash'],
            ].map(([k, l]) => `<option value="${k}" ${(config.llm?.gemini_model || 'gemini-3.5-flash') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field">
        <span>Chave Groq API</span>
        <input class="input mono" type="password" id="wizGroqKey" placeholder="gsk_..." value="${esc(config.llm?.groq_api_key || '')}" />
      </label>
      <div class="inline-row">
        <button type="button" class="btn btn-sm" id="wizTestLlmBtn">${icon('bolt', 14)}Testar conexão</button>
        <span id="wizTestLlmRes" class="muted"></span>
      </div>
    `;
  } else if (s === 3) {
    bodyHtml = `
      <div>
        <h3>Ingestão de VODs (yt-dlp)</h3>
        <p class="muted">Defina a resolução máxima e paralelismo de fragmentos para downloads de VODs concluídos.</p>
      </div>
      <div class="range-row">
        <label class="field">
          <span>Resolução máxima</span>
          <select class="input" id="wizMaxRes">
            ${[['720p', '720p HD'], ['1080p', '1080p Full HD (Recomendado)'], ['1440p', '1440p 2K']].map(([k, l]) => `<option value="${k}" ${(config.ingest?.max_resolution || '1080p') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Conexões paralelas (Fragments)</span>
          <input class="input mono" type="number" min="1" max="16" id="wizFragments" value="${config.ingest?.concurrent_fragments || 8}" />
        </label>
      </div>
    `;
  } else {
    bodyHtml = `
      <div>
        <h3>Perfil de conteúdo &amp; curadoria</h3>
        <p class="muted">Calibre durações alvo e limiares de score viral (S / A) para seus vídeos.</p>
      </div>
      <label class="field">
        <span>Perfil inteligente</span>
        <select class="input" id="wizContentMode">
          ${Object.entries(CONTENT_PRESETS).map(([k, p]) => `<option value="${k}" ${(config.curator?.content_mode || 'gaming_action') === k ? 'selected' : ''}>${p.label} — ${p.desc}</option>`).join('')}
        </select>
      </label>
      <div class="range-row">
        <label class="field"><span>Nota mínima Tier S</span><input class="input mono" type="number" id="wizTierS" value="${config.curator?.tier_s_threshold ?? 76}" /></label>
        <label class="field"><span>Nota mínima Tier A</span><input class="input mono" type="number" id="wizTierA" value="${config.curator?.tier_a_threshold ?? 55}" /></label>
      </div>
      <div class="range-row">
        <label class="field"><span>Máx. cortes por VOD</span><input class="input mono" type="number" id="wizMaxClips" value="${config.curator?.max_clips ?? 10}" /></label>
        <label class="field">
          <span>Duração mín / máx (s)</span>
          <div class="inline-row">
            <input class="input mono" type="number" id="wizMinDur" value="${config.curator?.min_clip_duration || 18}" />
            <input class="input mono" type="number" id="wizMaxDur" value="${config.curator?.max_clip_duration || 42}" />
          </div>
        </label>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="wiz-head">
      <div>
        <h2 id="wizTitle">Configuração inicial · NiceClip v4</h2>
        <span class="muted">Configure todo o pipeline visualmente — persistido em PostgreSQL</span>
      </div>
      <button type="button" class="btn btn-icon btn-ghost btn-sm" id="wizCloseBtn" aria-label="Fechar">${icon('x', 16)}</button>
    </div>
    <div class="wiz-steps">
      ${steps.map((label, i) => `
        <button type="button" class="wiz-step ${i + 1 === s ? 'active' : i + 1 < s ? 'done' : ''}" data-wiz-goto="${i + 1}">
          <b>${i + 1 < s ? '✓' : i + 1}</b><span>${label}</span>
        </button>`).join('')}
    </div>
    <div class="wiz-body">${bodyHtml}</div>
    <div class="wiz-foot">
      <button type="button" class="btn btn-ghost" id="wizSkipBtn">Configurar depois</button>
      <div class="inline-row">
        ${s > 1 ? '<button type="button" class="btn" id="wizPrevBtn">Voltar</button>' : ''}
        ${s < 4
          ? '<button type="button" class="btn btn-primary" id="wizNextBtn">Próxima etapa</button>'
          : `<button type="button" class="btn btn-primary" id="wizFinishBtn">${icon('check', 15)}Salvar e concluir</button>`}
      </div>
    </div>
  `;

  const syncStepInputs = () => {
    const c = getState().config || {};
    if (s === 1) {
      if ($('#wizWhisperModel')) c.whisper.default_model = $('#wizWhisperModel').value;
      if ($('#wizWhisperDevice')) c.whisper.device_preference = $('#wizWhisperDevice').value;
    } else if (s === 2) {
      let prov = $('#wizLlmProvider')?.value || 'gemini';
      const gKey = $('#wizGeminiKey')?.value.trim() || '';
      const grKey = $('#wizGroqKey')?.value.trim() || '';
      if (prov === 'ollama') {
        if (gKey) { prov = 'gemini'; if ($('#wizLlmProvider')) $('#wizLlmProvider').value = 'gemini'; }
        else if (grKey) { prov = 'groq'; if ($('#wizLlmProvider')) $('#wizLlmProvider').value = 'groq'; }
      }
      c.llm.provider = prov;
      c.llm.gemini_model = $('#wizGeminiModel')?.value || 'gemini-3.5-flash';
      c.llm.gemini_api_key = gKey || null;
      c.llm.groq_api_key = grKey || null;
    } else if (s === 3) {
      const mr = String($('#wizMaxRes')?.value || '1080p');
      c.ingest.max_resolution = mr.endsWith('p') ? mr : `${mr}p`;
      c.ingest.concurrent_fragments = parseInt($('#wizFragments')?.value, 10) || 8;
    } else if (s === 4) {
      c.curator.content_mode = $('#wizContentMode')?.value || 'gaming_action';
      c.curator.tier_s_threshold = parseFloat($('#wizTierS')?.value) || 76;
      c.curator.tier_a_threshold = parseFloat($('#wizTierA')?.value) || 55;
      c.curator.max_clips = parseInt($('#wizMaxClips')?.value, 10) || 10;
      c.curator.min_clip_duration = parseFloat($('#wizMinDur')?.value) || 18;
      c.curator.max_clip_duration = parseFloat($('#wizMaxDur')?.value) || 42;
    }
    setState({ config: c });
  };

  if ($('#wizContentMode')) {
    $('#wizContentMode').onchange = (e) => {
      const p = CONTENT_PRESETS[e.target.value];
      if (p) {
        if ($('#wizMinDur')) $('#wizMinDur').value = p.minDur;
        if ($('#wizMaxDur')) $('#wizMaxDur').value = p.maxDur;
        if ($('#wizTierS')) $('#wizTierS').value = p.tierS;
        if ($('#wizTierA')) $('#wizTierA').value = p.tierA;
      }
    };
  }

  const closeWiz = () => closeModal('#onboardingModal');
  if ($('#wizCloseBtn')) $('#wizCloseBtn').onclick = closeWiz;
  if ($('#wizSkipBtn')) $('#wizSkipBtn').onclick = closeWiz;

  root.querySelectorAll('[data-wiz-goto]').forEach((b) => {
    b.addEventListener('click', () => {
      syncStepInputs();
      currentWizStep = parseInt(b.dataset.wizGoto, 10);
      renderOnboardingStep();
    });
  });

  if ($('#wizPrevBtn')) {
    $('#wizPrevBtn').onclick = () => {
      syncStepInputs();
      currentWizStep--;
      renderOnboardingStep();
    };
  }

  if ($('#wizNextBtn')) {
    $('#wizNextBtn').onclick = () => {
      syncStepInputs();
      currentWizStep++;
      renderOnboardingStep();
    };
  }

  if ($('#wizPreloadBtn')) {
    $('#wizPreloadBtn').onclick = async () => {
      syncStepInputs();
      const cfg = getState().config;
      try {
        toast.info('Pré-carregando Whisper', 'Solicitando verificação/download ao gateway…');
        await api('/api/system/whisper/preload', {
          method: 'POST',
          body: {
            model: cfg.whisper?.default_model || 'base',
            device: cfg.whisper?.device_preference || 'auto',
          },
        });
        toast.ok('Download Whisper', 'Processo iniciado em background.');
      } catch (err) {
        toast.err('Falha no preload Whisper', err.message);
      }
    };
  }

  if ($('#wizTestLlmBtn')) {
    $('#wizTestLlmBtn').onclick = async () => {
      syncStepInputs();
      const cfg = getState().config;
      const resSpan = $('#wizTestLlmRes');
      if (resSpan) resSpan.textContent = 'Testando conexão…';
      try {
        const payload = {
          provider: cfg.llm.provider,
          gemini_api_key: cfg.llm.gemini_api_key,
          groq_api_key: cfg.llm.groq_api_key,
          gemini_model: cfg.llm.gemini_model,
        };
        const res = await api('/api/system/test-llm', { method: 'POST', body: payload });
        if (resSpan) {
          resSpan.innerHTML = res?.success
            ? `<span class="badge-status badge-success">OK · ${esc(res.message || 'Conectado')}</span>`
            : `<span class="badge-status badge-error">${esc(res?.message || 'Falha na conexão')}</span>`;
        }
      } catch (err) {
        if (resSpan) {
          resSpan.innerHTML = `<span class="badge-status badge-error">${esc(err.message)}</span>`;
        }
      }
    };
  }

  if ($('#wizFinishBtn')) {
    $('#wizFinishBtn').onclick = async () => {
      syncStepInputs();
      const c = getState().config;
      c.onboarding_completed = true;
      try {
        await api('/api/config', { method: 'POST', body: c });
        setState({ config: c });
        closeWiz();
        toast.ok('Setup concluído', 'NiceClip Studio configurado com sucesso.');
      } catch (err) {
        toast.err('Erro ao salvar setup', err.message);
      }
    };
  }
}
