import { useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Link2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import type { AppData } from '../types';
import {
  createCloudGist,
  decodePairingCode,
  encodePairingCode,
  pullCloudGist,
  pushCloudGist,
  type CloudSyncConfig,
} from '../utils/cloudSync';

interface CloudSyncModalProps {
  config: CloudSyncConfig | null;
  data: AppData;
  lastSyncedAt: string | null;
  onClose: () => void;
  onConfigSaved: (cfg: CloudSyncConfig) => void;
  onDisconnect: () => void;
  onApplyRemoteData: (data: AppData, updatedAt: string) => void;
  onManualSyncDone: (updatedAt: string) => void;
}

export function CloudSyncModal({
  config,
  data,
  lastSyncedAt,
  onClose,
  onConfigSaved,
  onDisconnect,
  onApplyRemoteData,
  onManualSyncDone,
}: CloudSyncModalProps) {
  const [setupMode, setSetupMode] = useState<'new' | 'pair'>('new');
  const [token, setToken] = useState(config?.token || '');
  const [gistId, setGistId] = useState(config?.gistId || '');
  const [pairingInput, setPairingInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCreateAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanToken = token.trim();
    if (!cleanToken) {
      setError('請先貼上您的 GitHub Token');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (gistId.trim()) {
        // Connect to existing Gist ID and pull
        const cfg: CloudSyncConfig = { token: cleanToken, gistId: gistId.trim() };
        const remote = await pullCloudGist(cfg);
        onConfigSaved({ ...cfg, lastSyncedAt: remote.updatedAt });
        onApplyRemoteData(remote.data, remote.updatedAt);
        setNotice('已連線至既有雲端空間並同步最新資料！');
      } else {
        // Create brand-new private Gist
        const { gistId: newGistId, updatedAt } = await createCloudGist(cleanToken, data);
        const cfg: CloudSyncConfig = { token: cleanToken, gistId: newGistId, lastSyncedAt: updatedAt };
        onConfigSaved(cfg);
        onManualSyncDone(updatedAt);
        setGistId(newGistId);
        setNotice('已建立私人雲端同步空間並完成首次上傳！');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '連線失敗，請檢查 Token 與網路狀態');
    } finally {
      setBusy(false);
    }
  };

  const handlePairDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodePairingCode(pairingInput);
    if (!decoded) {
      setError('配對碼格式不正確，請從第一台電腦複製完整的 MSYNC:... 配對碼');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const cfg: CloudSyncConfig = { token: decoded.token, gistId: decoded.gistId };
      const remote = await pullCloudGist(cfg);
      onConfigSaved({ ...cfg, lastSyncedAt: remote.updatedAt });
      onApplyRemoteData(remote.data, remote.updatedAt);
      setNotice('配對成功！已自動從雲端拉取另一台電腦的最新需求資料。');
    } catch (err) {
      setError(err instanceof Error ? err.message : '配對失敗，請確認配對碼是否有效');
    } finally {
      setBusy(false);
    }
  };

  const handleManualPull = async () => {
    if (!config) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const remote = await pullCloudGist(config);
      onApplyRemoteData(remote.data, remote.updatedAt);
      setNotice('已成功從雲端拉取最新資料！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '拉取失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleManualPush = async () => {
    if (!config) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { updatedAt } = await pushCloudGist(config, data);
      onManualSyncDone(updatedAt);
      setNotice('已將本機最新資料推送至雲端！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '推送失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyPairingCode = async () => {
    if (!config) return;
    try {
      await navigator.clipboard.writeText(encodePairingCode(config));
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      // ignore
    }
  };

  const formatTime = (iso: string | null) => {
    if (!iso) return '尚未同步';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('zh-TW', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        style={{ maxWidth: 540 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="跨電腦雲端同步設定"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cloud size={18} style={{ color: 'var(--accent)' }} />
            <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>跨電腦雲端自動同步</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {config ? (
            <>
              <div className="sync-status-card connected">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="sync-live-dot" />
                    <strong style={{ fontSize: '0.9rem' }}>已開啟 GitHub 私人雲端同步</strong>
                  </div>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    上次同步：{formatTime(lastSyncedAt)}
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.55 }}>
                  所有變更會在 1.5 秒內自動加密上傳至您的私人 GitHub Gist；在另一台電腦打開或切回分頁時，將自動拉取最新進度。
                </div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>
                  Gist ID：{config.gistId}
                </div>
              </div>

              {/* 1-Click Cross-Device Pairing */}
              <div className="sync-pair-box">
                <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>
                  <Link2 size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
                  在另一台電腦 1 秒完成配對
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                  點下方按鈕複製配對碼，貼到另一台電腦的「雲端同步 → 配對其他電腦」即可立即互通！
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyPairingCode}>
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? '已複製跨電腦配對碼！' : '複製跨電腦配對碼'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={handleManualPull}>
                  <Download size={14} />
                  <span>立即拉取雲端資料</span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={handleManualPush}>
                  <Upload size={14} />
                  <span>立即推送本機資料</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginLeft: 'auto', color: 'var(--prio-high)' }}
                  onClick={() => {
                    onDisconnect();
                    setNotice('');
                    setError('');
                  }}
                >
                  <CloudOff size={14} />
                  <span>解除同步綁定</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="sync-status-card">
                <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
                  為什麼不同電腦沒看到更新？
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  未開啟雲端同步前，資料僅儲存在該台電腦瀏覽器的本機空間（localStorage）。綁定您的 <strong>GitHub 私人 Gist</strong> 後，資料完全歸您私有，且所有電腦將自動雙向同步。
                </div>
              </div>

              <div className="view-pills" style={{ alignSelf: 'flex-start' }}>
                <button
                  type="button"
                  className={`pill-btn ${setupMode === 'new' ? 'active' : ''}`}
                  onClick={() => {
                    setSetupMode('new');
                    setError('');
                  }}
                >
                  <KeyRound size={13} />
                  <span>首次設定（第一台電腦）</span>
                </button>
                <button
                  type="button"
                  className={`pill-btn ${setupMode === 'pair' ? 'active' : ''}`}
                  onClick={() => {
                    setSetupMode('pair');
                    setError('');
                  }}
                >
                  <Link2 size={13} />
                  <span>貼上配對碼（第二台電腦）</span>
                </button>
              </div>

              {setupMode === 'new' ? (
                <form onSubmit={handleCreateAndSync} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <strong>步驟 1：</strong>
                    <a
                      href="https://github.com/settings/tokens/new?scopes=gist&description=Milestone%20Cloud%20Sync"
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: 'var(--accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    >
                      點此前往 GitHub 產生 Token（已預勾選 gist 權限）
                      <ExternalLink size={12} />
                    </a>
                    ，拉到最下方點「Generate token」並複製 <code>ghp_...</code>。
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="sync-token-input">
                      步驟 2：貼上 GitHub Token（僅存於您的瀏覽器）
                    </label>
                    <input
                      id="sync-token-input"
                      type="password"
                      className="input mono"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      autoFocus
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="sync-gist-input">
                      既有 Gist ID（首次設定請留空，系統將自動建立私人空間）
                    </label>
                    <input
                      id="sync-gist-input"
                      className="input mono"
                      value={gistId}
                      onChange={(e) => setGistId(e.target.value)}
                      placeholder="選填，首次使用留空即可"
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <RefreshCw size={14} className={busy ? 'spin-icon' : ''} />
                    <span>{busy ? '連線同步中...' : gistId.trim() ? '連線既有空間並拉取資料' : '建立私人雲端空間並開始同步'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePairDevice} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="sync-pair-input">
                      貼上從第一台電腦複製的配對碼（MSYNC:...）
                    </label>
                    <textarea
                      id="sync-pair-input"
                      className="textarea mono"
                      rows={3}
                      value={pairingInput}
                      onChange={(e) => setPairingInput(e.target.value)}
                      placeholder="MSYNC:eyJ0IjoiZ2hwXy4uLiIsImciOiIuLi4ifQ=="
                      autoFocus
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <RefreshCw size={14} className={busy ? 'spin-icon' : ''} />
                    <span>{busy ? '配對並拉取雲端資料中...' : '立即配對並同步雲端資料'}</span>
                  </button>
                </form>
              )}
            </>
          )}

          {error && <div className="sync-alert error">{error}</div>}
          {notice && <div className="sync-alert success">{notice}</div>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
