/**
 * NiceClip Studio v4.2 - Centralized Reactive State Store
 * Native Browser ES Module
 */

import { DEFAULT_CONFIG } from './config.js';

export const DEFAULT_STUDIO = {
  clipId: null,
  liveId: null,
  videoUrl: null,
  video: null,      // HTML5 video element reference for single/bottom video
  camVideo: null,   // HTML5 video element reference for top split Facecam
  fcVideo: null,    // HTML5 video element reference for Facecam crop canvas
  raf: 0,
  loop: true,
  fit: 'cover',
  start: 0,
  end: 0,
  words: [],
  hasFacecam: false,
  facecamBox: { x: 0.72, y: 0.04, width: 0.25, height: 0.28 },
  audioOffset: 0,
  audioCtx: null,
  captionStyle: {
    fontFamily: 'Montserrat',
    fontSize: 76,
    primaryColor: '#FFFFFF',
    highlightColor: '#FFE600',
    strokeWidth: 8,
  },
};

class StateStore {
  constructor() {
    this._state = {
      view: 'overview',
      config: structuredClone(DEFAULT_CONFIG),
      lives: [],
      clipIndex: new Map(),   // clipId -> { clip, live }
      exports: [],
      snapshot: null,
      gatewayOk: false,
      wsOk: false,
      jobs: new Map(),        // jobId -> { job_id, status, progress, stage, message, video_title, startedAt, ts }
      renders: new Map(),     // clipId -> { pct, msg, status, ts, log: [] }
      feed: [],
      feedPaused: false,
      energyCache: new Map(), // jobId -> AudioEnergyMap | null
      whisperPreload: null,   // { pct, msg, status }
      wizStep: 1,
      studio: structuredClone(DEFAULT_STUDIO),
    };
    this._listeners = new Map();
  }

  /**
   * Returns current state or a specific top-level slice.
   * @param {string} [key] Optional top-level state key
   * @returns {*}
   */
  getState(key) {
    if (key) return this._state[key];
    return this._state;
  }

  /**
   * Applies partial updates and dispatches notifications to subscribers.
   * Performs shallow object merge for 'studio' and 'config' to enable partial updates.
   * @param {Object} patch Partial state object
   */
  setState(patch) {
    if (!patch || typeof patch !== 'object') return;
    const changed = [];

    for (const [key, value] of Object.entries(patch)) {
      const prev = this._state[key];
      if (
        (key === 'studio' || key === 'config') &&
        prev &&
        typeof prev === 'object' &&
        !Array.isArray(prev) &&
        !(prev instanceof Map) &&
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        !(value instanceof Map)
      ) {
        this._state[key] = { ...prev, ...value };
      } else {
        this._state[key] = value;
      }
      changed.push({ key, prev, current: this._state[key] });
    }

    // Trigger key-specific subscribers
    for (const { key, prev, current } of changed) {
      const listeners = this._listeners.get(key);
      if (listeners) {
        for (const fn of listeners) {
          try {
            fn(current, prev, key);
          } catch (err) {
            console.error(`[state] Error in subscriber for '${key}':`, err);
          }
        }
      }
    }

    // Trigger wildcard subscribers
    const starListeners = this._listeners.get('*');
    if (starListeners) {
      for (const fn of starListeners) {
        try {
          fn(patch, this._state);
        } catch (err) {
          console.error('[state] Error in wildcard subscriber:', err);
        }
      }
    }
  }

  /**
   * Subscribes to changes on a specific key or '*' for all changes.
   * @param {string} key Top-level state key or '*'
   * @param {Function} fn Callback (current, prev, key) => void
   * @returns {Function} Unsubscribe function
   */
  subscribe(key, fn) {
    if (typeof fn !== 'function') return () => {};
    if (!this._listeners.has(key)) {
      this._listeners.set(key, new Set());
    }
    const set = this._listeners.get(key);
    set.add(fn);
    return () => set.delete(fn);
  }

  /**
   * Helper to rebuild clipIndex Map from state.lives
   */
  rebuildClipIndex() {
    this._state.clipIndex.clear();
    for (const live of this._state.lives || []) {
      for (const clip of live.clips || []) {
        this._state.clipIndex.set(clip.clipId, { clip, live });
      }
    }
  }

  /**
   * Resets studio state back to defaults
   */
  resetStudio() {
    this.setState({ studio: structuredClone(DEFAULT_STUDIO) });
  }
}

// Single state store instance
export const store = new StateStore();
export const getState = store.getState.bind(store);
export const setState = store.setState.bind(store);
export const subscribe = store.subscribe.bind(store);

// Direct state object reference for seamless migration
export const state = store.getState();
