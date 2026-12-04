import { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Camera,
  Check,
  Clock,
  Copy,
  Flame,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  MILESTONE_META,
  MILESTONE_ORDER,
  type AppData,
  type MilestoneStage,
  type Requirement,
} from '../types';
import { getLastCompletedStage, getNextStage } from '../utils/achievements';
import { buildTimelineStory, getWorkdayRemarkStreak } from '../utils/momentum';

interface DetailDrawerProps {
  req: Requirement;
  data: AppData;
  onClose: () => void;
  onEdit: (req: Requirement) => void;
  onDuplicate: (reqId: string) => void;
  onDelete: (reqId: string) => void;
  onToggleArchive?: (reqId: string) => void;
  onOpenHonorCard?: (req: Requirement) => void;
  onAdvanceMilestone: (reqId: string, stage: MilestoneStage, cx: number, cy: number) => void;
  onUndoMilestone: (reqId: string, stage: MilestoneStage) => void;
  onUpdateMilestoneDates: (
    reqId: string,
    stage: MilestoneStage,
    patch: { plannedDate?: string; completedAt?: string | null }
  ) => void;
  onAddNote: (reqId: string, content: string) => void;
  onDeleteNote: (reqId: string, noteId: string) => void;
}

export function DetailDrawer({
  req,
  data,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleArchive,
  onOpenHonorCard,
  onAdvanceMilestone,
  onUndoMilestone,
  onUpdateMilestoneDates,
  onAddNote,
  onDeleteNote,
}: DetailDrawerProps) {
  const [noteInput, setNoteInput] = useState('');
  const [drawerTab, setDrawerTab] = useState<'manage' | 'timeline'>('manage');

  const nextStage = getNextStage(req);
  const lastCompleted = getLastCompletedStage(req);
  const isProd = !!req.milestones.PROD.completedAt;
  const streak = useMemo(() => getWorkdayRemarkStreak(req), [req]);
  const story = useMemo(() => buildTimelineStory(req), [req]);

  const reqUnit = data.requestingUnits.find((u) => u.id === req.requestingUnitId);
  const leadUnit = data.leadUnits.find((u) => u.id === req.leadUnitId);
  const coUnits = data.coUnits.filter((u) => req.coUnitIds.includes(u.id));
  const systems = data.systems.filter((s) => req.systemIds.includes(s.id));
  const tags = data.tags.filter((t) => req.tagIds.includes(t.id));

  const submitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = noteInput.trim();
    if (!text) return;
    onAddNote(req.id, text);
    setNoteInput('');
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-box" onClick={(e) => e.stopPropagation()} aria-label="需求詳情">
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
              <span className={`prio-pill-inline pill-${req.priority}`}>
                {req.priority === 'HIGH' ? '高優先' : req.priority === 'MEDIUM' ? '中優先' : '低優先'}
              </span>
              {req.code && <span className="req-code">{req.code}</span>}
              {streak.isOnFire && (
                <span className="fire-streak-badge" title={`已連續 ${streak.streak} 個工作日更新備註`}>
                  <Flame size={12} />
                  <span>連續推進 {streak.streak} 天</span>
                </span>
              )}
              {systems.map((s) => (
                <span key={s.id} className="sys-pill">
                  <span className="tag-dot" style={{ background: s.color }} />
                  {s.code}
                </span>
              ))}
            </div>
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, lineHeight: 1.35 }}>
              {req.title}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {isProd && onOpenHonorCard && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => onOpenHonorCard(req)}
                title="生成榮譽投產卡 PNG"
              >
                <Camera size={15} />
              </button>
            )}
            {isProd && onToggleArchive && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => onToggleArchive(req.id)}
                title={req.archivedAt ? '從展示櫃移回活躍清單' : '封存入庫 3D 展示櫃'}
              >
                {req.archivedAt ? <ArchiveRestore size={15} /> : <Archive size={15} />}
              </button>
            )}
            <button type="button" className="icon-btn" onClick={() => onDuplicate(req.id)} title="一鍵複製為新需求">
              <Copy size={15} />
            </button>
            <button type="button" className="icon-btn" onClick={() => onEdit(req)} title="編輯基本資料">
              <Pencil size={15} />
            </button>
            <button type="button" className="icon-btn" onClick={() => onDelete(req.id)} title="移入回收箱">
              <Trash2 size={15} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉抽屜">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-tabs">
          <button
            type="button"
            className={`drawer-tab ${drawerTab === 'manage' ? 'active' : ''}`}
            onClick={() => setDrawerTab('manage')}
          >
            節點與備註 ({req.notes.length})
          </button>
          <button
            type="button"
            className={`drawer-tab ${drawerTab === 'timeline' ? 'active' : ''}`}
            onClick={() => setDrawerTab('timeline')}
          >
            <Clock size={13} />
            <span>實戰時間軸 ({story.events.length})</span>
          </button>
        </div>

        <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Units & Tags Summary */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
              padding: 12,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-hairline)',
              fontSize: '0.82rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>需求單位</div>
              <div style={{ fontWeight: 600 }}>{reqUnit?.name || '—'}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>主辦單位</div>
              <div style={{ fontWeight: 600 }}>{leadUnit?.name || '—'}</div>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 2 }}>協辦單位</div>
              <div style={{ fontWeight: 500 }}>
                {coUnits.length > 0 ? coUnits.map((u) => u.name).join('、') : '—'}
              </div>
            </div>
            {tags.length > 0 && (
              <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 5, paddingTop: 2 }}>
                {tags.map((t) => (
                  <span key={t.id} className="tag-chip" style={{ background: 'var(--bg-surface)' }}>
                    <span className="tag-dot" style={{ background: t.color }} />
                    {t.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          {drawerTab === 'timeline' ? (
            <section className="timeline-story-wrap">
              <div className="timeline-summary-row">
                <div className="timeline-stat-box">
                  <span>總歷時週期</span>
                  <strong className="mono">{story.totalCycleDays !== null ? `${story.totalCycleDays} 天` : '進行中'}</strong>
                </div>
                <div className="timeline-stat-box">
                  <span>交付節奏評估</span>
                  <strong
                    className={
                      story.overallVariance
                        ? `var-txt-${story.overallVariance.tone}`
                        : ''
                    }
                  >
                    {story.overallVariance ? story.overallVariance.text : '推進中'}
                  </strong>
                </div>
                <div className="timeline-stat-box">
                  <span>連續工作日備註</span>
                  <strong className="mono">{streak.streak} 天 {streak.isOnFire ? '🔥' : ''}</strong>
                </div>
              </div>

              {story.events.length === 0 ? (
                <div className="empty-state" style={{ padding: '32px 16px' }}>
                  尚無完成節點或備註事件，完成「需求提出」或寫下第一筆備註後即開始記錄實戰故事。
                </div>
              ) : (
                <div className="timeline-track">
                  {story.events.map((ev) => (
                    <div key={ev.id} className={`timeline-node kind-${ev.kind} ${ev.stage === 'PROD' ? 'is-prod' : ''}`}>
                      <div className="timeline-dot" />
                      <div className="timeline-card">
                        <div className="timeline-card-head">
                          <span className="mono timeline-date">{ev.date}</span>
                          {ev.durationDays !== null && ev.durationDays !== undefined && (
                            <span className="timeline-dur-chip">耗時 {ev.durationDays} 天</span>
                          )}
                          {ev.variance && (
                            <span className={`timeline-var-chip tone-${ev.variance.tone}`}>{ev.variance.text}</span>
                          )}
                        </div>
                        <div className="timeline-card-title">{ev.title}</div>
                        {ev.subtitle && <div className="timeline-card-sub mono">{ev.subtitle}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
              {/* Sequential 4-Stage Milestones Timeline */}
              <section>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
              里程碑節點（依序解鎖）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {MILESTONE_ORDER.map((stage, idx) => {
                const meta = MILESTONE_META[stage];
                const rec = req.milestones[stage];
                const isDone = !!rec.completedAt;
                const isNext = nextStage === stage;
                const isLastDone = lastCompleted === stage;

                return (
                  <div
                    key={stage}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: `1px solid ${isNext ? meta.colorVar : 'var(--border-hairline)'}`,
                      background: isDone ? 'var(--bg-surface)' : isNext ? meta.bgVar : 'var(--bg-canvas)',
                      opacity: !isDone && !isNext ? 0.62 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            display: 'grid',
                            placeItems: 'center',
                            background: isDone ? meta.colorVar : 'var(--bg-surface)',
                            color: isDone ? '#fff' : meta.colorVar,
                            border: `1.5px solid ${meta.colorVar}`,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                          }}
                        >
                          {isDone ? <Check size={13} strokeWidth={2.8} /> : !isNext ? <Lock size={11} /> : idx + 1}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{meta.label}</span>
                        <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          +{meta.xp} XP
                        </span>
                      </div>

                      {isNext && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ background: meta.colorVar, color: '#fff' }}
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            onAdvanceMilestone(req.id, stage, rect.left + rect.width / 2, rect.top + rect.height / 2);
                          }}
                        >
                          {stage === 'PROD' ? <Sparkles size={13} /> : <Check size={13} />}
                          <span>完成此階段</span>
                        </button>
                      )}

                      {isLastDone && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onUndoMilestone(req.id, stage)}
                          title="退回此階段"
                        >
                          <RotateCcw size={13} />
                          <span>退回</span>
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 3 }}>
                          預計日期
                        </label>
                        <input
                          type="date"
                          className="input mono"
                          style={{ height: 30, fontSize: '0.78rem' }}
                          value={rec.plannedDate}
                          onChange={(e) =>
                            onUpdateMilestoneDates(req.id, stage, { plannedDate: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 3 }}>
                          實際完成日
                        </label>
                        <input
                          type="date"
                          className="input mono"
                          style={{ height: 30, fontSize: '0.78rem' }}
                          value={rec.completedAt ?? ''}
                          disabled={!isDone}
                          onChange={(e) =>
                            onUpdateMilestoneDates(req.id, stage, {
                              completedAt: e.target.value || null,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Remarks / Notes Section */}
          <section>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
              備註紀錄 ({req.notes.length})
            </div>
            <form onSubmit={submitNote} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input
                id="drawer-note-input"
                className="input"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="新增進度備註、決議或待辦..."
              />
              <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
                <Plus size={15} />
                <span>新增</span>
              </button>
            </form>

            {req.notes.length === 0 ? (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '12px 0' }}>
                尚無備註紀錄
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[...req.notes].reverse().map((note) => (
                  <div
                    key={note.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.85rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {note.content}
                      </div>
                      <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>
                        {new Date(note.createdAt).toLocaleString('zh-TW', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 26, height: 26, flexShrink: 0 }}
                      onClick={() => onDeleteNote(req.id, note.id)}
                      aria-label="刪除備註"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
