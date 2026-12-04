import { useRef, useState } from 'react';
import { MILESTONE_META, type MilestoneStage } from '../types';
import { todayYMD } from '../utils/achievements';
import { playWheelTick } from '../utils/celebrate';

interface IosDateWheelProps {
  stage: MilestoneStage;
  plannedDate: string;
  completedAt: string | null;
  onChange: (patch: { plannedDate?: string; completedAt?: string | null }) => void;
  onClose: () => void;
}

function daysInMonth(y: number, m: number) {
  return new Date(y, m, 0).getDate();
}

function parseYMD(str: string | null) {
  if (str && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return { y, m, d };
  }
  const [y, m, d] = todayYMD().split('-').map(Number);
  return { y, m, d };
}

function formatYMD(y: number, m: number, d: number) {
  const maxD = daysInMonth(y, m);
  const cd = Math.min(Math.max(1, d), maxD);
  return `${y}-${String(m).padStart(2, '0')}-${String(cd).padStart(2, '0')}`;
}

export function IosDateWheel({
  stage,
  plannedDate,
  completedAt,
  onChange,
  onClose,
}: IosDateWheelProps) {
  const done = !!completedAt;
  const [kind, setKind] = useState<'planned' | 'actual'>(done ? 'actual' : 'planned');
  const lastTickRef = useRef(0);

  const activeKind = kind === 'actual' && done ? 'actual' : 'planned';
  const curStr = activeKind === 'actual' ? completedAt : plannedDate;
  const { y, m, d } = parseYMD(curStr);
  const maxD = daysInMonth(y, m);

  const applyPart = (part: 'y' | 'm' | 'd', newVal: number) => {
    let ny = y;
    let nm = m;
    let nd = d;
    const beforeVal = part === 'y' ? y : part === 'm' ? m : d;
    if (part === 'y') ny = Math.min(2032, Math.max(2023, newVal));
    if (part === 'm') nm = Math.min(12, Math.max(1, newVal));
    if (part === 'd') nd = Math.min(daysInMonth(ny, nm), Math.max(1, newVal));
    const afterVal = part === 'y' ? ny : part === 'm' ? nm : nd;
    if (afterVal !== beforeVal || !curStr) {
      playWheelTick();
    }
    const nextYmd = formatYMD(ny, nm, nd);
    if (activeKind === 'actual') onChange({ completedAt: nextYmd });
    else onChange({ plannedDate: nextYmd });
  };

  const handleWheel = (e: React.WheelEvent, part: 'y' | 'm' | 'd', curVal: number) => {
    e.preventDefault();
    e.stopPropagation();
    const now = performance.now();
    if (now - lastTickRef.current < 55) return;
    lastTickRef.current = now;
    applyPart(part, curVal + (e.deltaY > 0 ? 1 : -1));
  };

  const renderCol = (part: 'y' | 'm' | 'd', val: number, min: number, max: number, suffix: string) => {
    const offsets = [-2, -1, 0, 1, 2];
    return (
      <div className="ios-wheel-col" onWheel={(e) => handleWheel(e, part, val)}>
        {offsets.map((off) => {
          const v = val + off;
          if (v < min || v > max) {
            return (
              <div key={off} className="ios-wheel-item" style={{ visibility: 'hidden' }}>
                -
              </div>
            );
          }
          const cls = off === 0 ? 'active' : Math.abs(off) === 1 ? 'near' : '';
          const txt = part === 'y' ? `${v}` : `${String(v).padStart(2, '0')}${suffix}`;
          return (
            <div key={off} className={`ios-wheel-item ${cls}`} onClick={() => applyPart(part, v)}>
              {txt}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="ios-date-pop" onClick={(e) => e.stopPropagation()}>
      <div className="ios-date-tabs">
        <button
          type="button"
          className={`ios-date-tab ${activeKind === 'planned' ? 'active' : ''}`}
          onClick={() => setKind('planned')}
        >
          預計{MILESTONE_META[stage].short}日
        </button>
        <button
          type="button"
          className={`ios-date-tab ${activeKind === 'actual' ? 'active' : ''}`}
          disabled={!done}
          onClick={() => setKind('actual')}
        >
          實際完成日
        </button>
      </div>

      <div className="ios-wheel-stage" title="滑鼠滾輪上下滑動或點擊選擇">
        <div className="ios-wheel-highlight" />
        <div className="ios-wheel-mask-top" />
        <div className="ios-wheel-mask-bot" />
        {renderCol('y', y, 2023, 2032, '')}
        {renderCol('m', m, 1, 12, '月')}
        {renderCol('d', Math.min(d, maxD), 1, maxD, '日')}
      </div>

      <div className="ios-date-foot">
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ height: 24, padding: '0 7px', fontSize: '0.72rem' }}
            onClick={() =>
              activeKind === 'actual' ? onChange({ completedAt: todayYMD() }) : onChange({ plannedDate: todayYMD() })
            }
          >
            今天
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ height: 24, padding: '0 7px', fontSize: '0.72rem', color: 'var(--text-muted)' }}
            onClick={() =>
              activeKind === 'actual' ? onChange({ completedAt: null }) : onChange({ plannedDate: '' })
            }
          >
            清除
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ height: 24, padding: '0 10px', fontSize: '0.72rem' }}
          onClick={onClose}
        >
          完成
        </button>
      </div>
    </div>
  );
}
