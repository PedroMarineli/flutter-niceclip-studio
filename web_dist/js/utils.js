/**
 * NiceClip Studio v4.2 - General Utilities & Pure Helpers
 * Native Browser ES Module
 */

import { ICONS, STATUS_STAGE } from './config.js';

// DOM Selectors
export const $ = (selector, root = (typeof document !== 'undefined' ? document : null)) =>
  root ? root.querySelector(selector) : null;

export const $$ = (selector, root = (typeof document !== 'undefined' ? document : null)) =>
  root ? [...root.querySelectorAll(selector)] : [];

// HTML Entity Sanitizer (XSS Prevention)
const ESC_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c] || c);

// Time Formatter: converts seconds to M:SS or H:MM:SS
export function fmtTime(s) {
  s = Math.max(0, Number(s) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}

// Clock Formatter: HH:MM:SS
export function fmtClock(d = new Date()) {
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleTimeString('pt-BR', { hour12: false });
}

// Date Formatter: DD MMM, HH:MM
export function fmtDate(ts) {
  if (!ts) return '—';
  const date = typeof ts === 'number' ? new Date(ts > 1e11 ? ts : ts * 1000) : new Date(ts);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Duration Formatter: X s, X min Y s, or X h Y min
export function fmtDur(s) {
  s = Math.round(Number(s) || 0);
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'min ' + (s % 60) + 's';
  return Math.floor(m / 60) + 'h ' + (m % 60) + 'min';
}

// Short Identifier: returns the last 8 characters
export function shortId(id) {
  return String(id || '').slice(-8);
}

// SVG Icon Generator
export function icon(name, size = 16, sw = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

// Tier Color Variable Resolver
export function tierColor(tier) {
  if (tier === 'S') return 'var(--tier-s, #f59e0b)';
  if (tier === 'A') return 'var(--tier-a, #8b5cf6)';
  return 'var(--tier-b, #06b6d4)';
}

// Job Progress Stage Indexer (0 to 4)
export function stageIndex(job) {
  if (!job) return 0;
  if (job.status in STATUS_STAGE) return STATUS_STAGE[job.status];
  const p = job.progress || 0;
  if (p < 3) return 0;
  if (p < 25) return 1;
  if (p < 72) return 2;
  if (p < 100) return 3;
  return 4;
}

// Facecam Bounding Box Normalizer (clamps 0.0 to 1.0)
export function normalizeBox(box) {
  if (!box || !box.width || !box.height) return { x: 0.72, y: 0.04, width: 0.25, height: 0.28 };
  let { x, y, width, height } = box;
  if (width > 1 || height > 1) {
    x = x / 1920;
    y = y / 1080;
    width = width / 1920;
    height = height / 1080;
  }
  width = Math.min(0.8, Math.max(0.1, width));
  height = Math.min(0.8, Math.max(0.1, height));
  x = Math.min(1 - width, Math.max(0, x));
  y = Math.min(1 - height, Math.max(0, y));
  return { x, y, width, height };
}

/**
 * Deduplicates and normalizes hashtags (Bug 3 Solution).
 * - Accepts string[], comma/space-delimited string, or null/undefined
 * - Strips leading '#' repetitions
 * - Replaces empty/null elements
 * - Ensures single leading '#' prefix
 * - Case-insensitive deduplication using Set
 * - Preserves the casing of the first unique occurrence
 *
 * @param {string[]|string|null|undefined} tags
 * @returns {string[]} Array of normalized unique hashtags
 */
export function dedupeHashtags(tags) {
  if (!tags) return [];
  let list = [];
  if (Array.isArray(tags)) {
    list = tags;
  } else if (typeof tags === 'string') {
    list = tags.split(/[\s,]+/);
  } else {
    return [];
  }

  const seen = new Set();
  const result = [];

  for (const raw of list) {
    if (raw == null) continue;
    const tag = String(raw).trim();
    if (!tag) continue;
    const clean = tag.replace(/^#+/, '').trim();
    if (!clean) continue;
    const normalized = '#' + clean;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(normalized);
    }
  }
  return result;
}
