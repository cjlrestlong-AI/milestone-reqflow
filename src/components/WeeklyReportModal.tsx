import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Copy, Download, FileText, X } from 'lucide-react';
import type { AppData, Requirement } from '../types';
import { generateWeeklyReportMarkdown, renderHonorCardCanvas } from '../utils/momentum';
import { todayYMD } from '../utils/achievements';

interface WeeklyReportModalProps {
  data: AppData;
  initialReq?: Requirement | null;
  onClose: () => void;
}

export function WeeklyReportModal({ data, initialReq, onClose }: WeeklyReportModalProps) {
  const [tab, setTab] = useState<'card' | 'markdown'>(initialReq ? 'card' : 'card');
  const [selectedReqId, setSelectedReqId] = useState<string>(initialReq?.id || 'SUMMARY');
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const launchedReqs = useMemo(
    () => data.requirements.filter((r) => !r.deletedAt && !!r.milestones.PROD.completedAt),
    [data.requirements]
  );

  const featuredReq = useMemo(
    () => (selectedReqId === 'SUMMARY' ? null : data.requirements.find((r) => r.id === selectedReqId) ?? null),
    [selectedReqId, data.requirements]
  );

  const markdown = useMemo(() => generateWeeklyReportMarkdown(data), [data]);

  useEffect(() => {
    if (tab !== 'card' || !canvasRef.current) return;
    renderHonorCardCanvas(canvasRef.current, data, featuredReq);
  }, [tab, data, featuredReq]);

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = featuredReq
      ? `milestone-honor-${featuredReq.code || featuredReq.id}.png`
      : `milestone-weekly-summary-${todayYMD()}.png`;
    a.click();
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        style={{ maxWidth: 720 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="榮譽戰績卡與週報匯出"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>榮譽戰績卡 & 週報匯出</h2>
            <div className="view-pills" style={{ padding: 2 }}>
              <button
                type="button"
                className={`pill-btn ${tab === 'card' ? 'active' : ''}`}
                onClick={() => setTab('card')}
              >
                <Camera size={13} />
                <span>榮譽卡 PNG</span>
              </button>
              <button
                type="button"
                className={`pill-btn ${tab === 'markdown' ? 'active' : ''}`}
                onClick={() => setTab('markdown')}
              >
                <FileText size={13} />
                <span>週報文字</span>
              </button>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {tab === 'card' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  選擇卡片內容：
                </label>
                <select
                  className="select-input"
                  value={selectedReqId}
                  onChange={(e) => setSelectedReqId(e.target.value)}
                  style={{ minWidth: 260, flex: 1 }}
                >
                  <option value="SUMMARY">📊 整體週報戰績總覽卡</option>
                  {launchedReqs.map((r) => (
                    <option key={r.id} value={r.id}>
                      🏆 {r.code ? `[${r.code}] ` : ''}{r.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="honor-canvas-wrap">
                <canvas ref={canvasRef} className="honor-canvas" />
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                自動彙整本週投產亮點、階段推進、連續工作日燃燒項目與下週排程，可直接貼進 Teams、Line 或 Email：
              </div>
              <textarea
                className="text-input mono"
                readOnly
                value={markdown}
                rows={15}
                style={{ fontSize: '0.78rem', lineHeight: 1.6, resize: 'vertical', padding: 12 }}
              />
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            關閉
          </button>
          {tab === 'card' ? (
            <button type="button" className="btn btn-primary" onClick={handleDownloadPng}>
              <Download size={14} />
              <span>下載高畫質 PNG 卡片</span>
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleCopyMarkdown}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? '已複製到剪貼簿！' : '一鍵複製週報'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
