/**
 * NiceClip Studio v4.2 - Exports View Module (Blueprint)
 * File: js/views/exports.js
 * 
 * Features:
 * - Ready-to-Publish 9:16 Vertical Video Cards Gallery (1080x1920)
 * - File Metadata Display (Size in MB, Duration, Resolution, Creation Date)
 * - Direct One-Click MP4 Download with Native HTML5 download Attribute
 * - External Browser Tab Preview & Clipboard Link Copy Action
 * - "Abrir Pasta" Host Action Button (/api/exports/open-folder)
 * - Lazy Video Preview Player Integration with 0 Sockets on Idle
 */

import { API } from '../config.js';
import { $, esc, icon, fmtDate } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';
import { navigate } from '../router.js';
import { renderExportPreview } from '../ui/player.js';

/**
 * Fetches exported videos list from backend gateway and hydrates state.
 */
export async function loadExports() {
  try {
    const list = await api('/api/exports');
    if (Array.isArray(list)) {
      setState({ exports: list });
      if (getState().view === 'exports') {
        renderExports();
      }
    }
  } catch (err) {
    console.warn('[exports] loadExports error:', err);
  }
}

/**
 * Renders the Exports gallery cards grid.
 */
export function renderExports() {
  const list = getState().exports || [];
  const total = list.reduce((a, x) => a + (x.fileSizeMb || 0), 0);

  const expSummary = $('#expSummary');
  if (expSummary) {
    expSummary.textContent = `${list.length} vídeo(s) renderizado(s) · ${total.toFixed(1)} MB no disco`;
  }

  const exportsGrid = $('#exportsGrid');
  if (!exportsGrid) return;

  if (!list.length) {
    exportsGrid.innerHTML = `
      <div class="card empty" style="grid-column:1/-1">
        <div class="ico">${icon('down', 24)}</div>
        <b>Nada exportado ainda</b>
        <span>Abra um corte no Estúdio 9:16 e clique em “Renderizar” para gerar seu primeiro vídeo vertical.</span>
        <button class="btn btn-primary" onclick="navigate('library')" style="margin-top:12px">
          Ir para Biblioteca (Passo 2)
        </button>
      </div>`;
    return;
  }

  exportsGrid.innerHTML = list.map((x) => {
    const downloadUrl = x.downloadUrl?.startsWith('http')
      ? x.downloadUrl
      : `${API}${x.downloadUrl}`;
    const exportItem = { ...x, downloadUrl };

    return `
      <div class="card export" data-export-id="${esc(x.filename || '')}">
        ${renderExportPreview(exportItem)}
        <div class="name" title="${esc(x.filename)}">${esc(x.filename)}</div>
        <div class="meta">
          <span>${x.fileSizeMb ? `${x.fileSizeMb.toFixed(1)} MB` : '—'}${x.durationSec ? ` · ${Math.round(x.durationSec)}s` : ''}</span>
          <span>${fmtDate(x.createdAt)}</span>
        </div>
        <div class="actions">
          <a class="btn btn-sm btn-primary" href="${esc(downloadUrl)}" download="${esc(x.filename)}" title="Baixar arquivo MP4 para o seu computador">
            ${icon('down', 14)}<span>Baixar</span>
          </a>
          <a class="btn btn-sm btn-ghost" href="${esc(downloadUrl)}" target="_blank" rel="noopener" title="Abrir vídeo em nova aba do navegador">
            ${icon('ext', 14)}<span>Abrir</span>
          </a>
          <button class="btn btn-sm btn-ghost" data-copy-link="${esc(downloadUrl)}" title="Copiar link do vídeo para a área de transferência">
            <span>Copiar Link</span>
          </button>
        </div>
      </div>`;
  }).join('');
}

/**
 * Initializes Exports view event listeners and folder opening triggers.
 */
export function initExports() {
  const expRefresh = $('#expRefresh');
  if (expRefresh) {
    expRefresh.addEventListener('click', () => {
      loadExports().then(() => toast.info('Exportações atualizadas', 'Lista de vídeos recarregada.'));
    });
  }

  // Handle "Abrir Pasta" action
  const btnOpenExportsFolder = $('#btnOpenExportsFolder');
  if (btnOpenExportsFolder) {
    btnOpenExportsFolder.addEventListener('click', async () => {
      try {
        await api('/api/exports/open-folder', { method: 'POST' });
        toast.ok('Pasta aberta', 'Diretório de exportações exibido no gerenciador de arquivos.');
      } catch (err) {
        toast.info('Diretório de Exportações', 'Vídeos salvos em data/exports/ no container.');
      }
    });
  }

  // Handle delegated click on "Copiar Link"
  const exportsGrid = $('#exportsGrid');
  if (exportsGrid) {
    exportsGrid.addEventListener('click', async (e) => {
      const copyBtn = e.target.closest('[data-copy-link]');
      if (copyBtn) {
        const link = copyBtn.dataset.copyLink;
        if (link && navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(link);
            toast.ok('Link copiado', 'URL do vídeo copiada para a área de transferência.');
          } catch {
            toast.info('Link do vídeo', link);
          }
        }
      }
    });
  }

  window.addEventListener('niceclip:exports-changed', () => {
    loadExports();
  });
}
