import { useEffect, useRef, useState } from 'react';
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastTickRef = useRef(0);

  const activeKind = kind === 'actual' && done ? 'actual' : 'planned';
  const curStr = activeKind === 'actual' ? completedAt : plannedDate;
  const { y, m, d } = parseYMD(curStr);
  const maxD = daysInMonth(y, m);

  const stateRef = useRef({ y, m, d, activeKind, curStr, onChange });
  stateRef.current = { y, m, d, activeKind, curStr, onChange };

  const applyPart = (part: 'y' | 'm' | 'd', newVal: number) => {
    const s = stateRef.current;
    let ny = s.y;
    let nm = s.m;
    let nd = s.d;
    const beforeVal = part === 'y' ? s.y : part === 'm' ? s.m : s.d;
    if (part === 'y') ny = Math.min(2032, Math.max(2023, newVal));
    if (part === 'm') nm = Math.min(12, Math.max(1, newVal));
    if (part === 'd') nd = Math.min(daysInMonth(ny, nm), Math.max(1, newVal));
    const afterVal = part === 'y' ? ny : part === 'm' ? nm : nd;
    if (afterVal !== beforeVal || !s.curStr) {
      playWheelTick();
    }
    const nextYmd = formatYMD(ny, nm, nd);
    if (s.activeKind === 'actual') s.onChange({ completedAt: nextYmd });
    else s.onChange({ plannedDate: nextYmd });
  };

  // Native non-passive wheel listener prevents background page scroll jitter & flashing
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - lastTickRef.current < 50) return;
      lastTickRef.current = now;
      const col = (e.target as HTMLElement | null)?.closest('[data-wheel-part]') as HTMLElement | null;
      const part = (col?.dataset.wheelPart as 'y' | 'm' | 'd' | undefined) ?? 'd';
      const s = stateRef.current;
      const curVal = part === 'y' ? s.y : part === 'm' ? s.m : s.d;
      applyPart(part, curVal + (e.deltaY > 0 ? 1 : -1));
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  const renderCol = (part: 'y' | 'm' | 'd', val: number, min: number, max: number, suffix: string) => {
    const offsets = [-2, -1, 0, 1, 2];
    return (
      <div className="ios-wheel-col" data-wheel-part={part}>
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
          onClick={() => {
            playWheelTick();
            setKind('planned');
          }}
        >
          預計{MILESTONE_META[stage].short}日
        </button>
        <button
          type="button"
          className={`ios-date-tab ${activeKind === 'actual' ? 'active' : ''}`}
          disabled={!done}
          onClick={() => {
            playWheelTick();
            setKind('actual');
          }}
        >
          實際完成日
        </button>
      </div>

      <div ref={stageRef} className="ios-wheel-stage" title="滑鼠滾輪上下滑動或點擊選擇">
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
            onClick={() => {
              playWheelTick();
              if (activeKind === 'actual') onChange({ completedAt: todayYMD() });
              else onChange({ plannedDate: todayYMD() });
            }}
          >
            今天
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ height: 24, padding: '0 7px', fontSize: '0.72rem', color: 'var(--text-muted)' }}
            onClick={() => {
              playWheelTick();
              if (activeKind === 'actual') onChange({ completedAt: null });
              else onChange({ plannedDate: '' });
            }}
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
