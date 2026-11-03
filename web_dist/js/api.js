/**
 * =====================================================================
 * NiceClip Studio — Unified API & Upload Client (ES Module)
 * File: web_dist/js/api.js
 * =====================================================================
 */
import { API } from './config.js';
import { toast } from './ui/toast.js';

/**
 * Standardized error class for API failures.
 */
export class ApiError extends Error {
  /**
   * @param {string} message - Error description.
   * @param {number} status - HTTP status code (0 for network/abort errors).
   * @param {any} [data=null] - Server response body or original error.
   */
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Unified async fetch wrapper communicating with Go Gateway.
 *
 * @param {string} path - Endpoint path (e.g. '/api/lives') or absolute URL.
 * @param {Object} [opts={}] - Fetch configuration options.
 * @param {string} [opts.method='GET'] - HTTP method.
 * @param {any} [opts.body] - Request payload (Object, FormData, Blob, string).
 * @param {Object} [opts.headers] - Custom HTTP headers.
 * @param {boolean} [opts.showToast=false] - Display error toast on failure.
 * @param {string} [opts.toastTitle] - Custom title for the error toast.
 * @param {AbortSignal} [opts.signal] - AbortSignal for request cancellation.
 * @returns {Promise<any>} Resolves to parsed JSON or text response.
 * @throws {ApiError} On non-2xx status code or network failure.
 */
export async function api(path, opts = {}) {
  const url = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${API}${path.startsWith('/') ? path : '/' + path}`;

  const fetchOpts = {
    method: opts.method || 'GET',
    headers: { ...(opts.headers || {}) },
    signal: opts.signal,
  };

  // Automatic JSON serialization and Content-Type header management
  if (opts.body !== undefined && opts.body !== null) {
    if (opts.body instanceof FormData || opts.body instanceof Blob || opts.body instanceof ArrayBuffer) {
      fetchOpts.body = opts.body;
    } else if (typeof opts.body === 'object') {
      if (!fetchOpts.headers['Content-Type']) {
        fetchOpts.headers['Content-Type'] = 'application/json';
      }
      fetchOpts.body = JSON.stringify(opts.body);
    } else {
      fetchOpts.body = opts.body;
    }
  }

  let res;
  try {
    res = await fetch(url, fetchOpts);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Requisição cancelada pelo cliente', 0, err);
    }
    const errMsg = 'Gateway inacessível ou falha de conexão de rede';
    if (opts.showToast) {
      try {
        toast('err', opts.toastTitle || 'Falha de Conexão', errMsg);
      } catch {}
    }
    throw new ApiError(errMsg, 0, err);
  }

  // Handle 204 No Content
  if (res.status === 204) {
    return null;
  }

  // Parse response body
  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
  }

  // Validate HTTP status
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    if (data && typeof data === 'object') {
      errMsg = data.detail || data.message || data.error || errMsg;
    } else if (typeof data === 'string' && data.trim()) {
      errMsg = data.trim();
    }
    if (opts.showToast) {
      try {
        toast('err', opts.toastTitle || 'Erro na requisição', errMsg);
      } catch {}
    }
    throw new ApiError(errMsg, res.status, data);
  }

  return data;
}

// REST helper shortcuts
api.get = (path, opts) => api(path, { ...opts, method: 'GET' });
api.post = (path, body, opts) => api(path, { ...opts, method: 'POST', body });
api.put = (path, body, opts) => api(path, { ...opts, method: 'PUT', body });
api.patch = (path, body, opts) => api(path, { ...opts, method: 'PATCH', body });
api.delete = (path, opts) => api(path, { ...opts, method: 'DELETE' });

/**
 * Upload a video file via XMLHttpRequest with fine-grained upload progress events.
 *
 * @param {File|Blob} file - The video file to be uploaded.
 * @param {Function} [onProgress] - Callback: ({ loaded, total, percent, speedMBs, etaSec, lengthComputable }) => void
 * @param {Object} [options={}] - Additional upload options.
 * @param {string} [options.url] - Override upload URL (defaults to `${API}/api/upload/video`).
 * @param {string} [options.fieldName='file'] - Form field name for the file.
 * @param {Object} [options.extraFields] - Optional extra FormData key-value pairs.
 * @param {AbortSignal} [options.signal] - AbortSignal to cancel the upload.
 * @param {boolean} [options.showToast=true] - Display error toast on failure.
 * @returns {Promise<Object>} Resolves with `{ success, filename, file_path, file_size_bytes, url, relative_url }`.
 */
export function uploadVideo(file, onProgress, options = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      const err = new ApiError('Nenhum arquivo fornecido para upload', 400);
      reject(err);
      return;
    }

    const targetUrl = options.url || `${API}/api/upload/video`;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', targetUrl);

    // Abort controller integration
    if (options.signal) {
      if (options.signal.aborted) {
        reject(new ApiError('Upload cancelado antes do início', 0));
        return;
      }
      options.signal.addEventListener('abort', () => {
        xhr.abort();
        reject(new ApiError('Upload cancelado pelo usuário', 0));
      });
    }

    const t0 = performance.now();

    xhr.upload.onprogress = (e) => {
      if (!onProgress) return;
      if (e.lengthComputable) {
        const percent = (e.loaded / e.total) * 100;
        const elapsedSec = (performance.now() - t0) / 1000;
        const speedMBs = (e.loaded / 1048576) / Math.max(elapsedSec, 0.1);
        const remainingMB = (e.total - e.loaded) / 1048576;
        const etaSec = remainingMB / Math.max(speedMBs, 0.01);

        onProgress({
          loaded: e.loaded,
          total: e.total,
          percent,
          speedMBs,
          etaSec,
          lengthComputable: true,
        });
      } else {
        onProgress({
          loaded: e.loaded,
          total: 0,
          percent: null,
          speedMBs: 0,
          etaSec: 0,
          lengthComputable: false,
        });
      }
    };

    xhr.onload = () => {
      let res = {};
      try {
        res = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        res = { detail: xhr.responseText };
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(res);
      } else {
        const errMsg = res.detail || res.message || `Falha no upload (HTTP ${xhr.status})`;
        if (options.showToast ?? true) {
          try {
            toast('err', 'Falha no upload', errMsg, 8000);
          } catch {}
        }
        reject(new ApiError(errMsg, xhr.status, res));
      }
    };

    xhr.onerror = () => {
      const errMsg = 'Gateway inacessível durante o upload do vídeo';
      if (options.showToast ?? true) {
        try {
          toast('err', 'Falha no upload', errMsg);
        } catch {}
      }
      reject(new ApiError(errMsg, 0));
    };

    xhr.onabort = () => {
      reject(new ApiError('Upload cancelado', 0));
    };

    const fd = new FormData();
    fd.append(options.fieldName || 'file', file, file.name);

    if (options.extraFields) {
      for (const [key, val] of Object.entries(options.extraFields)) {
        fd.append(key, val);
      }
    }

    xhr.send(fd);
  });
}

/**
 * Upload an image or overlay asset.
 *
 * @param {File|Blob} file - The image file.
 * @param {Object} [options={}] - Options.
 * @returns {Promise<Object>} Resolves with `{ success, filename, url, relativeUrl }`.
 */
export async function uploadImage(file, options = {}) {
  const fd = new FormData();
  fd.append('file', file, file.name);
  return api('/api/upload/image', {
    method: 'POST',
    body: fd,
    showToast: options.showToast ?? true,
    toastTitle: 'Falha no upload de imagem',
  });
}
