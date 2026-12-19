import { useSyncExternalStore } from 'react';
import { STORAGE_KEYS } from './config';
import type { AiFeature, AiMode } from './types';

/**
 * AI settings and per-call usage for this browser tab.
 *
 * The API key lives only in sessionStorage: it is cleared when the tab closes,
 * it is never written to localStorage, and it is never bundled into the site.
 * The mode (demo or live) is not a secret and is kept in localStorage.
 */

export type UsageRecord = {
  id: number;
  at: string;
  feature: AiFeature;
  mode: AiMode;
  model: string;
  inputTokens: number;
  outputTokens: number;
  simulated: boolean;
  costUsd: number;
};

export type AiState = {
  mode: AiMode;
  apiKey: string | null;
  usage: UsageRecord[];
};

const USAGE_KEY = 'freelance-dashboard:ai-usage';
const MAX_USAGE_RECORDS = 100;
const INITIAL: AiState = { mode: 'demo', apiKey: null, usage: [] };

let state: AiState = INITIAL;
let loaded = false;
let nextUsageId = 1;
const listeners = new Set<() => void>();

function readStorage<T>(read: () => T | null): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}

function load(): void {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  const mode = readStorage(() => window.localStorage.getItem(STORAGE_KEYS.mode));
  const apiKey = readStorage(() => window.sessionStorage.getItem(STORAGE_KEYS.apiKey));
  const usageRaw = readStorage(() => window.sessionStorage.getItem(USAGE_KEY));
  let usage: UsageRecord[] = [];
  try {
    usage = usageRaw ? (JSON.parse(usageRaw) as UsageRecord[]) : [];
  } catch {
    usage = [];
  }
  nextUsageId = usage.reduce((max, record) => Math.max(max, record.id), 0) + 1;
  state = { mode: mode === 'live' ? 'live' : 'demo', apiKey: apiKey || null, usage };
}

function update(patch: Partial<AiState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function writeStorage(write: () => void): void {
  try {
    write();
  } catch {
    // Storage blocked: the setting still applies for this page view.
  }
}

export function subscribeAi(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAiState(): AiState {
  load();
  return state;
}

export function setAiMode(mode: AiMode): void {
  writeStorage(() => window.localStorage.setItem(STORAGE_KEYS.mode, mode));
  update({ mode });
}

export function saveApiKey(apiKey: string): void {
  const trimmed = apiKey.trim();
  writeStorage(() => window.sessionStorage.setItem(STORAGE_KEYS.apiKey, trimmed));
  update({ apiKey: trimmed || null });
}

export function forgetApiKey(): void {
  writeStorage(() => window.sessionStorage.removeItem(STORAGE_KEYS.apiKey));
  update({ apiKey: null });
}

export function recordAiUsage(entry: Omit<UsageRecord, 'id' | 'at'>): UsageRecord {
  const record: UsageRecord = { ...entry, id: nextUsageId++, at: new Date().toISOString() };
  const usage = [record, ...state.usage].slice(0, MAX_USAGE_RECORDS);
  writeStorage(() => window.sessionStorage.setItem(USAGE_KEY, JSON.stringify(usage)));
  update({ usage });
  return record;
}

export function clearAiUsage(): void {
  writeStorage(() => window.sessionStorage.removeItem(USAGE_KEY));
  update({ usage: [] });
}

/** Subscribes a component to AI settings. Server render and hydration use the demo defaults. */
export function useAiState(): AiState {
  return useSyncExternalStore(subscribeAi, getAiState, () => INITIAL);
}

/** Test helper: forgets in-memory state so the next read loads from storage again. */
export function resetAiStateForTests(): void {
  state = INITIAL;
  loaded = false;
  nextUsageId = 1;
  listeners.clear();
}
