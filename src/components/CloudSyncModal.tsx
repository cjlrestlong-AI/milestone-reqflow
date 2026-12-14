import { useState } from 'react';
import {
  Bookmark,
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
  buildMagicSyncUrl,
  createCloudGist,
  decodePairingCode,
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
  const [copiedLink, setCopiedLink] = useState(false);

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
        const cfg: CloudSyncConfig = { token: cleanToken, gistId: gistId.trim() };
        const remote = await pullCloudGist(cfg);
        onConfigSaved({ ...cfg, lastSyncedAt: remote.updatedAt });
        onApplyRemoteData(remote.data, remote.updatedAt);
        setNotice('已連線至既有雲端空間並同步最新資料！');
      } else {
        const { gistId: newGistId, updatedAt } = await createCloudGist(cleanToken, data);
        const cfg: CloudSyncConfig = { token: cleanToken, gistId: newGistId, lastSyncedAt: updatedAt };
        onConfigSaved(cfg);
        onManualSyncDone(updatedAt);
        setGistId(newGistId);
        setNotice('已開啟雲端同步！現在只要點「複製專屬同步網址」傳到另一台電腦點開即可互通。');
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
      setError('連結或配對碼格式不正確，請貼上第一台電腦複製的專屬同步網址');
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
      setNotice('配對成功！已自動同步另一台電腦的最新需求資料。');
    } catch (err) {
      setError(err instanceof Error ? err.message : '配對失敗，請確認連結是否有效');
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

  const handleCopyMagicUrl = async () => {
    if (!config) return;
    try {
      await navigator.clipboard.writeText(buildMagicSyncUrl(config));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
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
                    <strong style={{ fontSize: '0.9rem' }}>已開啟雲端自動雙向同步</strong>
                  </div>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    上次同步：{formatTime(lastSyncedAt)}
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.55 }}>
                  每次編輯會於 1.5 秒內自動存到您的 GitHub 私人空間；切到另一台電腦打開或回到分頁時會自動更新到最新版。
                </div>
              </div>

              {/* 1-Click Magic Sync Bookmark Link */}
              <div className="sync-pair-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', fontWeight: 700, marginBottom: 5 }}>
                  <Bookmark size={14} style={{ color: 'var(--accent)' }} />
                  <span>一鍵專屬同步書籤連結（免貼碼、免重設）</span>
                </div>
                <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginBottom: 11, lineHeight: 1.55 }}>
                  把這個連結傳到您自己的 Teams / 微信 / Email，<strong>在另一台電腦直接點開就會自動完成綁定並拉取最新資料</strong>（點開後網址列會自動隱藏金鑰，存成書籤即可永久自動同步）。
                </div>
                <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleCopyMagicUrl}>
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedLink ? '已複製專屬同步網址！直接傳給另一台電腦點開即可' : '複製專屬同步網址'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={handleManualPull}>
                  <Download size={14} />
                  <span>立即拉取雲端</span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={handleManualPush}>
                  <Upload size={14} />
                  <span>立即推送本機</span>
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
                  <span>解除綁定</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="sync-status-card">
                <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
                  只需設定這一次，之後用「專屬同步網址」一鍵互通所有電腦
                </div>
                <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  第一台電腦連上您的 GitHub 私人空間後，系統會產生一條專屬連結；其他電腦<strong>直接點開該連結</strong>就會自動同步，完全免重複設定。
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
                  <span>首次開啟（第一台電腦）</span>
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
                  <span>貼上同步網址</span>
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
                      點此前往 GitHub 一鍵產生金鑰（已預勾選 gist 權限）
                      <ExternalLink size={12} />
                    </a>
                    ，拉到最下方點「Generate token」複製即可。
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="sync-token-input">
                      步驟 2：貼上金鑰（僅保存在本機瀏覽器）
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

                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <RefreshCw size={14} className={busy ? 'spin-icon' : ''} />
                    <span>{busy ? '建立私人雲端空間中...' : '開啟雲端同步並產生專屬連結'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePairDevice} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="sync-pair-input">
                      貼上從第一台電腦複製的專屬同步網址（或直接點開該網址也會自動配對）
                    </label>
                    <textarea
                      id="sync-pair-input"
                      className="textarea mono"
                      rows={3}
                      value={pairingInput}
                      onChange={(e) => setPairingInput(e.target.value)}
                      placeholder="https://cjlrestlong-ai.github.io/milestone-reqflow/#sync=MSYNC:..."
                      autoFocus
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <RefreshCw size={14} className={busy ? 'spin-icon' : ''} />
                    <span>{busy ? '配對並拉取雲端資料中...' : '立即配對並同步'}</span>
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
