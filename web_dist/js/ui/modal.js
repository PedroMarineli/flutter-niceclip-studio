/**
 * NiceClip Studio v4.2 - Native HTML5 Modal & Dialog Manager
 * Controls #onboardingModal and #settings-modal with full accessibility,
 * focus restoration, backdrop clicks, and settings persistence.
 * 
 * @module ui/modal
 */

import { $, $$, esc } from '../utils.js';
import { CONTENT_PRESETS } from '../config.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from './toast.js';

// SVG Icons used within modals
const MODAL_ICONS = {
  x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  bolt: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
  down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>',
  check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'
};

/** @type {WeakMap<HTMLDialogElement, HTMLElement|null>} Tracks active elements for focus restoration */
const previousFocusMap = new WeakMap();

/**
 * Resolves an element or selector string to an HTMLDialogElement.
 * @param {HTMLDialogElement|string} dialogOrSelector 
 * @returns {HTMLDialogElement|null}
 */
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
 * @param {HTMLDialogElement|string} dialogOrSelector - Dialog instance or DOM selector.
 * @returns {boolean} True if successfully opened.
 */
export function openModal(dialogOrSelector) {
  const dialog = resolveDialog(dialogOrSelector);
  if (!dialog || !(dialog instanceof HTMLDialogElement)) {
    console.warn('[modal] Target is not a valid HTMLDialogElement:', dialogOrSelector);
    return false;
  }

  if (dialog.open) return true;

  // Store trigger element for accessibility focus return
  if (document.activeElement instanceof HTMLElement) {
    previousFocusMap.set(dialog, document.activeElement);
  }

  // Backdrop click listener (clicking outside .modal-box closes the modal)
  if (!dialog.dataset.hasBackdropListener) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        closeModal(dialog);
      }
    });
    dialog.dataset.hasBackdropListener = 'true';
  }

  dialog.showModal();
  return true;
}

/**
 * Closes an open native HTML5 dialog and restores focus.
 * 
 * @param {HTMLDialogElement|string} dialogOrSelector - Dialog instance or DOM selector.
 * @returns {boolean} True if successfully closed.
 */
export function closeModal(dialogOrSelector) {
  const dialog = resolveDialog(dialogOrSelector);
  if (!dialog || !(dialog instanceof HTMLDialogElement)) {
    return false;
  }

  if (dialog.open) {
    dialog.close();
  }

  // Restore focus to previous element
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

/**
 * Initializes listeners and behavior for the quick Hardware & AI Settings modal.
 */
export function initSettingsModal() {
  const openBtn = $('#openHwSettingsBtn');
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
          ? `Sim (${diag.gpu_device_name || 'NVIDIA GPU'}, CUDA ${diag.cuda_version || '12'})`
          : 'Não (CPU)';
        const encTxt = diag.recommended_encoder || 'libx264';
        diagStatus.innerHTML = `<b>GPU Detectada:</b> ${gpuTxt}<br><b>Encoder Recomendado:</b> ${encTxt}<br><b>Faster-Whisper:</b> ${diag.faster_whisper_available ? 'Ativo' : 'Fallback Heurístico'}`;
      }
    } catch (e) {
      console.warn('[settings-modal] load error:', e);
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
        const updated = await api('/api/config', { method: 'PATCH', body: JSON.stringify(patch) });
        
        const currentConfig = getState().config;
        setState({
          config: {
            ...currentConfig,
            whisper: { ...currentConfig.whisper, ...(updated?.whisper || patch.whisper) },
            studio: { ...currentConfig.studio, ...(updated?.studio || patch.studio) },
          }
        });

        toast.ok('Configurações Salvas!', 'Hardware & IA atualizados com sucesso.');
        closeModal(modal);
      } catch (err) {
        toast.err('Erro ao salvar configurações', err.message || 'Falha na comunicação');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Salvar Configurações';
      }
    };
  }
}

/* =====================================================================
   Onboarding Wizard Modal Controller (#onboardingModal)
   ===================================================================== */

let currentWizStep = 1;

/**
 * Opens the onboarding setup wizard at a specified step (1-4).
 * @param {number} [step=1] 
 */
export function openOnboarding(step = 1) {
  currentWizStep = Math.max(1, Math.min(4, step));
  renderOnboardingStep();
  openModal('#onboardingModal');
}

/**
 * Initializes the header button for the Onboarding Setup Wizard.
 */
export function initOnboardingModal() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('#openOnboardingBtn')) {
      openOnboarding(1);
    }
  });
}

/**
 * Renders the active onboarding wizard step into #onboardingRoot.
 */
function renderOnboardingStep() {
  const s = currentWizStep;
  const config = getState().config || {};
  const root = $('#onboardingRoot');
  if (!root) return;

  const steps = ['1. Whisper & Áudio', '2. Diretor de Cortes LLM', '3. Ingestão & Lives', '4. Curadoria & Legendas'];

  let bodyHtml = '';
  if (s === 1) {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Transcrição Neural Real com Faster-Whisper</h3>
        <p class="muted" style="font-size:13px">O NiceClip v4.2 usa o <b>Faster-Whisper</b> para gerar legendas karaokê sincronizadas palavra por palavra e identificar picos de fala. Os modelos ficam salvos no volume Docker para não baixar novamente.</p>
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
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn btn-sm btn-primary" id="wizPreloadBtn">${MODAL_ICONS.down}Pré-baixar / Verificar Modelo Agora</button>
        <span class="muted" style="font-size:12px">Opcional: garante que o modelo já esteja em cache antes da primeira live.</span>
      </div>
      <div id="whisperPreloadBox" hidden style="display:grid;gap:6px"></div>
    `;
  } else if (s === 2) {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Diretor Semântico de Cortes & Copywriting (LLM)</h3>
        <p class="muted" style="font-size:13px">A LLM atua como diretor inteligente: refina início e fim dos cortes (Smart Trim), descarta momentos vazios, caça histórias em tom calmo e cria títulos magnéticos com hashtags.</p>
      </div>
      <label class="field">
        <span>Provedor LLM</span>
        <select class="input" id="wizLlmProvider">
          ${[
            ['gemini', 'Google Gemini 2.5 Flash (Gratuito no Google AI Studio)'],
            ['groq', 'Groq Cloud — Llama 3.3 70B (Gratuito / Ultra-rápido)'],
            ['openai', 'OpenAI — GPT-4o Mini'],
            ['ollama', 'Ollama Local (Rodando na sua máquina)'],
            ['offline', 'Modo Offline (Gerador heurístico local sem API Key)'],
          ].map(([k, l]) => `<option value="${k}" ${config.llm?.provider === k ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </label>
      <div class="range-row">
        <label class="field"><span>Chave Gemini API (se usar Gemini)</span><input class="input mono" type="password" id="wizGeminiKey" placeholder="AIzaSy..." value="${esc(config.llm?.gemini_api_key || '')}" /></label>
        <label class="field"><span>Modelo Gemini</span>
          <select class="input" id="wizGeminiModel">
            ${[
              ['gemini-3.5-flash', 'Gemini 3.5 Flash (Recomendado · Free Tier)'],
              ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite (Ultra Rápido · Free Tier)'],
              ['gemini-flash-latest', 'Gemini Flash (Última Versão Estável)'],
              ['gemini-1.5-flash', 'Gemini 1.5 Flash (Legado)']
            ].map(([k, l]) => `<option value="${k}" ${(config.llm?.gemini_model || 'gemini-3.5-flash') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field"><span>Chave Groq API (se usar Groq)</span><input class="input mono" type="password" id="wizGroqKey" placeholder="gsk_..." value="${esc(config.llm?.groq_api_key || '')}" /></label>
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn btn-sm" id="wizTestLlmBtn">${MODAL_ICONS.bolt}Testar Conexão</button>
        <span id="wizTestLlmRes" class="muted" style="font-size:12.5px"></span>
      </div>
    `;
  } else if (s === 3) {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Ingestão de Vídeos & Monitoramento de Lives Ao Vivo</h3>
        <p class="muted" style="font-size:13px">Configure a velocidade de download do <code>yt-dlp</code> e a duração dos blocos para quando você colocar uma <b>live que ainda está ao vivo</b>.</p>
      </div>
      <div class="range-row">
        <label class="field">
          <span>Resolução Máxima de Download</span>
          <select class="input" id="wizMaxRes">
            ${[['720p', '720p HD'], ['1080p', '1080p Full HD (Recomendado)'], ['1440p', '1440p 2K']].map(([k, l]) => `<option value="${k}" ${(config.ingest?.max_resolution || '1080p') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Conexões Paralelas (Fragments yt-dlp)</span>
          <input class="input mono" type="number" min="1" max="16" id="wizFragments" value="${config.ingest?.concurrent_fragments || 8}" />
        </label>
      </div>
    `;
  } else {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Perfil de Conteúdo & Curadoria Inteligente</h3>
        <p class="muted" style="font-size:13px">Escolha o estilo principal das suas lives para calibrar automaticamente durações (multi-janela), pesos de áudio/visão e o Diretor LLM.</p>
      </div>
      <label class="field">
        <span>Predefinição Inteligente (1-Clique)</span>
        <select class="input" id="wizContentMode">
          ${Object.entries(CONTENT_PRESETS).map(([k, p]) => `<option value="${k}" ${(config.curator?.content_mode || 'gaming_action') === k ? 'selected' : ''}>${p.label} — ${p.desc}</option>`).join('')}
        </select>
      </label>
      <div class="range-row">
        <label class="field"><span>Nota Mínima Tier S</span><input class="input mono" type="number" id="wizTierS" value="${config.curator?.tier_s_threshold ?? 76}" /></label>
        <label class="field"><span>Nota Mínima Tier A</span><input class="input mono" type="number" id="wizTierA" value="${config.curator?.tier_a_threshold ?? 55}" /></label>
      </div>
      <div class="range-row">
        <label class="field"><span>Máx. Cortes por Live/Bloco</span><input class="input mono" type="number" id="wizMaxClips" value="${config.curator?.max_clips ?? 10}" /></label>
        <label class="field"><span>Duração Mín / Máx (s)</span>
          <div style="display:flex;gap:6px">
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
        <h2 id="wizTitle" style="font-size:18px;font-weight:800">Configuração Inicial · NiceClip v4.2</h2>
        <span class="muted" style="font-size:12.5px">Configure todo o ecossistema visualmente — sem editar arquivos .env</span>
      </div>
      <button class="btn btn-icon btn-ghost" id="wizCloseBtn" aria-label="Fechar">${MODAL_ICONS.x}</button>
    </div>
    <div class="wiz-steps">
      ${steps.map((label, i) => `
        <button class="wiz-step ${i + 1 === s ? 'active' : i + 1 < s ? 'done' : ''}" data-wiz-goto="${i + 1}">
          <b>${i + 1 < s ? '✓' : i + 1}</b><span>${label.split('. ')[1]}</span>
        </button>`).join('')}
    </div>
    <div class="wiz-body">${bodyHtml}</div>
    <div class="wiz-foot">
      <button class="btn btn-ghost" id="wizSkipBtn">Concluir depois</button>
      <div style="display:flex;gap:8px">
        ${s > 1 ? `<button class="btn" id="wizPrevBtn">Voltar</button>` : ''}
        ${s < 4
          ? `<button class="btn btn-primary" id="wizNextBtn">Próxima etapa →</button>`
          : `<button class="btn btn-primary" id="wizFinishBtn">${MODAL_ICONS.check}Salvar e Começar a Usar</button>`}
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
      c.ingest.max_resolution = mr.endsWith('p') ? mr : mr + 'p';
      c.ingest.live_chunk_duration_sec = parseInt($('#wizLiveChunk')?.value, 10) || 180;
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

  root.querySelectorAll('[data-wiz-goto]').forEach((b) => b.addEventListener('click', () => {
    syncStepInputs();
    currentWizStep = parseInt(b.dataset.wizGoto, 10);
    renderOnboardingStep();
  }));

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
        toast.info('Pré-carregando Whisper', 'Solicitando download do modelo ao gateway...');
        await api('/api/system/whisper/preload', {
          method: 'POST',
          body: JSON.stringify({
            model: cfg.whisper?.default_model || 'base',
            device: cfg.whisper?.device_preference || 'auto'
          })
        });
        toast.ok('Download Whisper', 'Processo iniciado em background via container.');
      } catch (err) {
        toast.err('Falha Whisper Preload', err.message);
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
        const res = await api('/api/system/test-llm', { method: 'POST', body: JSON.stringify(payload) });
        if (resSpan) resSpan.innerHTML = `<span style="color:var(--green)">✓ ${esc(res?.message || 'Conexão OK!')}</span>`;
      } catch (err) {
        if (resSpan) resSpan.innerHTML = `<span style="color:var(--red)">✕ ${esc(err.message)}</span>`;
      }
    };
  }

  if ($('#wizFinishBtn')) {
    $('#wizFinishBtn').onclick = async () => {
      syncStepInputs();
      const c = getState().config;
      c.onboarding_completed = true;
      try {
        await api('/api/config', { method: 'POST', body: JSON.stringify(c) });
        setState({ config: c });
        closeWiz();
        toast.ok('Setup concluído!', 'NiceClip Studio configurado com sucesso.');
      } catch (err) {
        toast.err('Erro ao salvar setup', err.message);
      }
    };
  }
}
