import { Check, Lock, Sparkles } from 'lucide-react';
import { MILESTONE_META, MILESTONE_ORDER, type MilestoneStage, type Requirement } from '../types';
import { getLastCompletedStage, getNextStage } from '../utils/achievements';
import { IosDateWheel } from './IosDateWheel';

interface MilestoneStepperProps {
  req: Requirement;
  recentlyUnlockedKey: string | null;
  onAdvance: (reqId: string, stage: MilestoneStage, clientX: number, clientY: number) => void;
  onUndo: (reqId: string, stage: MilestoneStage) => void;
  bulkEdit?: boolean;
  openDateStage?: MilestoneStage | null;
  onToggleDateStage?: (e: React.MouseEvent, stage: MilestoneStage) => void;
  onUpdateStageDate?: (stage: MilestoneStage, patch: { plannedDate?: string; completedAt?: string | null }) => void;
}

function formatShortDate(ymd: string | null): string {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[1]}/${parts[2]}`;
}

export function MilestoneStepper({
  req,
  recentlyUnlockedKey,
  onAdvance,
  onUndo,
  bulkEdit,
  openDateStage,
  onToggleDateStage,
  onUpdateStageDate,
}: MilestoneStepperProps) {
  const nextStage = getNextStage(req);
  const lastCompleted = getLastCompletedStage(req);

  return (
    <div className="stepper" role="group" aria-label={`${req.code} 里程碑進度`}>
      {MILESTONE_ORDER.map((stage, idx) => {
        const meta = MILESTONE_META[stage];
        const rec = req.milestones[stage];
        const isCompleted = !!rec.completedAt;
        const isNext = nextStage === stage;
        const isLocked = !isCompleted && !isNext;
        const isLastCompleted = lastCompleted === stage;
        const isJustUnlocked = recentlyUnlockedKey === `${req.id}:${stage}`;
        const datePickerOpen = openDateStage === stage;

        const prevStage = idx > 0 ? MILESTONE_ORDER[idx - 1] : null;
        const connectorFilled = prevStage ? !!req.milestones[prevStage].completedAt && isCompleted : false;

        const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          if (isNext) {
            onAdvance(req.id, stage, cx, cy);
          } else if (isLastCompleted) {
            onUndo(req.id, stage);
          }
        };

        const tooltip = isNext
          ? `點擊完成「${meta.label}」 (+${meta.xp} XP)`
          : isLastCompleted
            ? `已完成 ${rec.completedAt}（點擊可退回此階段）`
            : isCompleted
              ? `已完成 ${rec.completedAt}`
              : `需先完成前置階段`;

        const displayDate = rec.completedAt
          ? formatShortDate(rec.completedAt)
          : rec.plannedDate
            ? formatShortDate(rec.plannedDate)
            : '';

        return (
          <div
            key={stage}
            style={{
              display: 'contents',
            }}
          >
            {idx > 0 && (
              <div className="step-connector" aria-hidden="true">
                <div
                  className={`step-connector-fill ${connectorFilled ? 'filled' : ''}`}
                  style={{ background: meta.colorVar }}
                />
              </div>
            )}
            <div
              className={`step-item ${isCompleted ? 'is-completed' : ''} ${isNext ? 'is-next' : ''}`}
              style={
                {
                  '--node-color': meta.colorVar,
                  '--node-bg': meta.bgVar,
                } as React.CSSProperties
              }
            >
              <button
                type="button"
                className={`step-node ${isCompleted ? 'completed' : isNext ? 'next' : 'locked'} ${
                  isNext && stage === 'PROD' ? 'is-prod-next' : ''
                } ${isJustUnlocked ? 'just-unlocked' : ''}`}
                onClick={handleClick}
                disabled={isLocked}
                title={tooltip}
                aria-label={`${req.code} ${meta.label}`}
              >
                {isCompleted ? (
                  <Check size={18} strokeWidth={2.8} />
                ) : isNext ? (
                  stage === 'PROD' ? (
                    <Sparkles size={17} strokeWidth={2.3} />
                  ) : (
                    <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                      {idx + 1}
                    </span>
                  )
                ) : (
                  <Lock size={14} strokeWidth={2.2} />
                )}
              </button>
              <span className="step-label">{meta.short}</span>
              <button
                type="button"
                className={`step-date step-date-btn ${bulkEdit ? 'in-edit' : ''} ${datePickerOpen ? 'open' : ''}`}
                onClick={(e) => onToggleDateStage?.(e, stage)}
                title={`點擊以滾輪選擇「${meta.label}」日期`}
              >
                {displayDate || (bulkEdit ? '設日期' : '—')}
              </button>
              {datePickerOpen && (
                <IosDateWheel
                  stage={stage}
                  plannedDate={rec.plannedDate}
                  completedAt={rec.completedAt}
                  onChange={(patch) => onUpdateStageDate?.(stage, patch)}
                  onClose={() => onToggleDateStage?.({ stopPropagation: () => {} } as React.MouseEvent, stage)}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
