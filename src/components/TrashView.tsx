import { useMemo } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { AppData, Priority } from '../types';
import { getCompletedCount } from '../utils/achievements';

interface TrashViewProps {
  data: AppData;
  onRestoreReq: (reqId: string) => void;
}

const PRIO_LABEL: Record<Priority, string> = {
  HIGH: '高優先',
  MEDIUM: '中優先',
  LOW: '低優先',
};

export function TrashView({ data, onRestoreReq }: TrashViewProps) {
  const trashed = useMemo(
    () =>
      data.requirements
        .filter((r) => !!r.deletedAt)
        .sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || '')),
    [data.requirements]
  );

  const unitMap = useMemo(() => {
    const m = new Map<string, string>();
    [...data.requestingUnits, ...data.leadUnits, ...data.coUnits].forEach((u) => m.set(u.id, u.name));
    return m;
  }, [data.requestingUnits, data.leadUnits, data.coUnits]);

  const sysMap = useMemo(() => new Map(data.systems.map((s) => [s.id, s])), [data.systems]);

  if (trashed.length === 0) {
    return (
      <div className="empty-state">
        <div style={{ marginBottom: 8, opacity: 0.45 }}>
          <Trash2 size={28} />
        </div>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>回收箱目前為空</div>
        <div style={{ fontSize: '0.82rem' }}>刪除的需求會安全保存於此，隨時可無限次恢復</div>
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          marginBottom: 14,
          padding: '10px 14px',
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-hairline)',
          fontSize: '0.82rem',
          color: 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>回收箱內的項目永久安全保留，無法徹底刪除，隨時可一鍵恢復。</span>
        <span className="mono" style={{ color: 'var(--text-muted)' }}>
          共 {trashed.length} 筆
        </span>
      </div>

      <div className="req-list">
        {trashed.map((req) => (
          <article
            key={req.id}
            className={`req-card prio-${req.priority}`}
            style={{
              opacity: 0.92,
              gridTemplateColumns: 'minmax(0, 1fr) auto',
            }}
          >
            <div className="card-foil-clip">
              <span className={`corner-ribbon ribbon-${req.priority}`}>{PRIO_LABEL[req.priority]}</span>
            </div>
            <div className="req-left">
              <div className="req-info" style={{ cursor: 'default' }}>
                <div className="req-head">
                  {req.code && <span className="req-code">{req.code}</span>}
                  {req.systemIds.map((sid) => {
                    const sys = sysMap.get(sid);
                    if (!sys) return null;
                    return (
                      <span key={sid} className="sys-pill">
                        <span className="tag-dot" style={{ background: sys.color }} />
                        {sys.code}
                      </span>
                    );
                  })}
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    移入於 {(req.deletedAt || '').slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <h3 className="req-title">{req.title}</h3>
                <div className="req-meta-row">
                  {unitMap.get(req.requestingUnitId) && <span>需：{unitMap.get(req.requestingUnitId)}</span>}
                  {unitMap.get(req.leadUnitId) && <span>· 主：{unitMap.get(req.leadUnitId)}</span>}
                  <span>
                    · 已完成 {getCompletedCount(req)}/4 階段 · {req.notes.length} 則備註
                  </span>
                </div>
              </div>
            </div>
            <div className="req-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onRestoreReq(req.id)}>
                <RotateCcw size={13} />
                <span>恢復需求</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
