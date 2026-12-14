/**
 * NiceClip Studio v4.4 - Exports Gallery View Module
 * File: js/views/exports.js
 */

import { API } from '../config.js';
import { $, esc, icon, fmtDate } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';
import { renderExportPreview } from '../ui/player.js';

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

export function renderExports() {
  const list = getState().exports || [];
  const total = list.reduce((a, x) => a + (x.fileSizeMb || 0), 0);

  const expSummary = $('#expSummary');
  if (expSummary) {
    expSummary.textContent = `${list.length} vídeo(s) 9:16 · ${total.toFixed(1)} MB em disco`;
  }

  const exportsGrid = $('#exportsGrid');
  if (!exportsGrid) return;

  if (!list.length) {
    exportsGrid.innerHTML = `
      <div class="panel empty" style="grid-column:1/-1">
        <div class="ico">${icon('down', 20)}</div>
        <b>Nenhuma exportação concluída</b>
        <span>Abra um corte no Estúdio 9:16 e clique em Renderizar para gerar o MP4 final.</span>
        <button type="button" class="btn btn-primary" onclick="navigate('library')">Abrir Biblioteca</button>
      </div>`;
    return;
  }

  exportsGrid.innerHTML = list.map((x) => {
    const downloadUrl = x.downloadUrl?.startsWith('http')
      ? x.downloadUrl
      : `${API}${x.downloadUrl}`;
    const exportItem = { ...x, downloadUrl };

    return `
      <article class="panel export" data-export-id="${esc(x.filename || '')}">
        ${renderExportPreview(exportItem)}
        <div class="export-body">
          <div class="name" title="${esc(x.filename)}">${esc(x.filename)}</div>
          <div class="meta">
            <span>${x.fileSizeMb ? `${x.fileSizeMb.toFixed(1)} MB` : '—'}${x.durationSec ? ` · ${Math.round(x.durationSec)}s` : ''}</span>
            <span>${fmtDate(x.createdAt)}</span>
          </div>
          <div class="actions">
            <a class="btn btn-sm btn-primary" href="${esc(downloadUrl)}" download="${esc(x.filename)}" title="Baixar MP4">
              ${icon('down', 13)}<span>Baixar</span>
            </a>
            <a class="btn btn-sm" href="${esc(downloadUrl)}" target="_blank" rel="noopener" title="Abrir player em nova aba">
              ${icon('ext', 13)}<span>Abrir</span>
            </a>
            <button type="button" class="btn btn-sm btn-ghost" data-copy-link="${esc(downloadUrl)}" title="Copiar link direto">
              ${icon('copy', 13)}<span>Link</span>
            </button>
            <button type="button" class="btn btn-sm btn-ghost btn-danger" data-del-export="${esc(x.filename)}" title="Excluir exportação" aria-label="Excluir ${esc(x.filename)}">
              ${icon('trash', 13)}
            </button>
          </div>
        </div>
      </article>`;
  }).join('');
}

export function initExports() {
  const expRefresh = $('#expRefresh');
  if (expRefresh) {
    expRefresh.addEventListener('click', () => {
      loadExports().then(() => toast.info('Exportações atualizadas', 'Galeria sincronizada com o disco.'));
    });
  }

  const btnOpenExportsFolder = $('#btnOpenExportsFolder');
  if (btnOpenExportsFolder) {
    btnOpenExportsFolder.addEventListener('click', async () => {
      try {
        await api('/api/exports/open-folder', { method: 'POST' });
        toast.ok('Pasta aberta', 'Diretório de exportações aberto no sistema.');
      } catch {
        toast.info('Diretório de Exportações', 'Arquivos salvos em data/exports/.');
      }
    });
  }

  const exportsGrid = $('#exportsGrid');
  if (exportsGrid) {
    exportsGrid.addEventListener('click', async (e) => {
      const copyBtn = e.target.closest('[data-copy-link]');
      if (copyBtn) {
        const link = copyBtn.dataset.copyLink;
        if (link && navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(link);
            toast.ok('Link copiado', 'URL do MP4 copiada para a área de transferência.');
          } catch {
            toast.info('Link do vídeo', link);
          }
        }
        return;
      }

      const delBtn = e.target.closest('[data-del-export]');
      if (delBtn) {
        const filename = delBtn.dataset.delExport;
        if (!filename || !confirm(`Excluir permanentemente ${filename}?`)) return;
        try {
          await api(`/api/exports/${encodeURIComponent(filename)}`, { method: 'DELETE' });
          toast.ok('Exportação excluída', filename);
          loadExports();
        } catch (err) {
          toast.err('Falha ao excluir exportação', err.message);
        }
      }
    });
  }

  window.addEventListener('niceclip:exports-changed', () => {
    loadExports();
  });
}
