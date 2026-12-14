import type { AppData } from '../types';

export interface CloudSyncConfig {
  token: string;
  gistId: string;
  lastSyncedAt?: string;
}

export interface CloudSyncPayload {
  version: number;
  updatedAt: string;
  data: AppData;
}

const SYNC_CONFIG_KEY = 'milestone_cloud_sync_v1';
const LOCAL_UPDATED_KEY = 'milestone_local_updated_at_v1';
const GIST_FILENAME = 'milestone-data.json';

export function loadSyncConfig(): CloudSyncConfig | null {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudSyncConfig;
    if (parsed?.token && parsed?.gistId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveSyncConfig(cfg: CloudSyncConfig | null) {
  try {
    if (!cfg) localStorage.removeItem(SYNC_CONFIG_KEY);
    else localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function getLocalUpdatedAt(): string {
  try {
    return localStorage.getItem(LOCAL_UPDATED_KEY) || '';
  } catch {
    return '';
  }
}

export function setLocalUpdatedAt(iso: string) {
  try {
    localStorage.setItem(LOCAL_UPDATED_KEY, iso);
  } catch {
    // ignore
  }
}

export function encodePairingCode(cfg: CloudSyncConfig): string {
  const json = JSON.stringify({ t: cfg.token.trim(), g: cfg.gistId.trim() });
  return `MSYNC:${btoa(unescape(encodeURIComponent(json)))}`;
}

export function buildMagicSyncUrl(cfg: CloudSyncConfig): string {
  const code = encodePairingCode(cfg);
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://cjlrestlong-ai.github.io/milestone-reqflow/';
  return `${base}#sync=${encodeURIComponent(code)}`;
}

export function decodePairingCode(input: string): { token: string; gistId: string } | null {
  try {
    let clean = input.trim();
    const hashMatch = clean.match(/#sync=([^&\s]+)/i);
    if (hashMatch) {
      clean = decodeURIComponent(hashMatch[1]);
    }
    const b64 = clean.startsWith('MSYNC:') ? clean.slice(6).trim() : clean;
    const json = decodeURIComponent(escape(atob(b64)));
    const parsed = JSON.parse(json) as { t?: string; g?: string };
    if (parsed?.t && parsed?.g) {
      return { token: parsed.t.trim(), gistId: parsed.g.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export function extractSyncFromWindowHash(): { token: string; gistId: string } | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.includes('sync=')) return null;
  return decodePairingCode(hash);
}

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

/**
 * Creates a new private (secret) GitHub Gist storing the current AppData.
 */
export async function createCloudGist(
  token: string,
  data: AppData
): Promise<{ gistId: string; updatedAt: string }> {
  const updatedAt = new Date().toISOString();
  const payload: CloudSyncPayload = { version: 1, updatedAt, data };

  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      description: '股票組需求管理 · Milestone 雲端同步資料（私人）',
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      res.status === 401
        ? 'GitHub Token 無效或已過期，請確認已勾選 gist 權限'
        : err.message || `建立雲端空間失敗 (HTTP ${res.status})`
    );
  }

  const json = (await res.json()) as { id: string };
  return { gistId: json.id, updatedAt };
}

/**
 * Pushes AppData to an existing GitHub Gist.
 */
export async function pushCloudGist(
  cfg: CloudSyncConfig,
  data: AppData,
  updatedAt?: string
): Promise<{ updatedAt: string }> {
  const ts = updatedAt || new Date().toISOString();
  const payload: CloudSyncPayload = { version: 1, updatedAt: ts, data };

  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
    method: 'PATCH',
    headers: authHeaders(cfg.token),
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      res.status === 401
        ? 'GitHub Token 無效或權限不足（需包含 gist 權限）'
        : res.status === 404
          ? '找不到對應的雲端 Gist，請確認 Gist ID 或重新建立'
          : err.message || `同步上傳失敗 (HTTP ${res.status})`
    );
  }

  return { updatedAt: ts };
}

/**
 * Pulls the latest AppData from the GitHub Gist.
 */
export async function pullCloudGist(cfg: CloudSyncConfig): Promise<CloudSyncPayload> {
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
    method: 'GET',
    headers: authHeaders(cfg.token),
    cache: 'no-store',
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      res.status === 401
        ? 'GitHub Token 無效或已過期'
        : res.status === 404
          ? '找不到對應的雲端同步空間 (404)'
          : err.message || `讀取雲端資料失敗 (HTTP ${res.status})`
    );
  }

  const gist = (await res.json()) as {
    updated_at?: string;
    files?: Record<string, { content?: string; truncated?: boolean; raw_url?: string }>;
  };

  const file = gist.files?.[GIST_FILENAME];
  if (!file) {
    throw new Error(`雲端 Gist 中找不到 ${GIST_FILENAME}`);
  }

  let rawText = file.content || '';
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, { cache: 'no-store' });
    rawText = await rawRes.text();
  }

  const parsed = JSON.parse(rawText) as CloudSyncPayload | AppData;
  if ('data' in parsed && parsed.data && Array.isArray(parsed.data.requirements)) {
    return {
      version: parsed.version || 1,
      updatedAt: parsed.updatedAt || gist.updated_at || new Date().toISOString(),
      data: parsed.data,
    };
  }
  if ('requirements' in parsed && Array.isArray(parsed.requirements)) {
    return {
      version: 1,
      updatedAt: gist.updated_at || new Date().toISOString(),
      data: parsed,
    };
  }
  throw new Error('雲端資料格式不正確');
}
