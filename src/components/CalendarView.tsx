import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  MILESTONE_META,
  MILESTONE_ORDER,
  type AppData,
  type MilestoneStage,
  type Requirement,
} from '../types';
import { todayYMD } from '../utils/achievements';

interface CalendarViewProps {
  data: AppData;
  onSelectReq: (req: Requirement) => void;
  onQuickAddOnDate: (ymd: string) => void;
  onRescheduleMilestone: (reqId: string, stage: MilestoneStage, newYmd: string) => void;
}

interface CalEvent {
  req: Requirement;
  stage: MilestoneStage;
  date: string;
  isCompleted: boolean;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function toYMD(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function CalendarView({
  data,
  onSelectReq,
  onQuickAddOnDate,
  onRescheduleMilestone,
}: CalendarViewProps) {
  const today = todayYMD();
  const [cursor, setCursor] = useState(() => {
    const [y, m] = today.split('-').map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDay, setSelectedDay] = useState<string>(today);
  const [visibleStages, setVisibleStages] = useState<Record<MilestoneStage, boolean>>({
    PROPOSED: true,
    SIT: true,
    UAT: true,
    PROD: true,
  });
  const [dragEvent, setDragEvent] = useState<{ reqId: string; stage: MilestoneStage } | null>(null);
  const [dragOverYmd, setDragOverYmd] = useState<string | null>(null);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const req of data.requirements) {
      if (req.deletedAt) continue;
      for (const stage of MILESTONE_ORDER) {
        if (!visibleStages[stage]) continue;
        const rec = req.milestones[stage];
        const date = rec.completedAt || rec.plannedDate;
        if (!date) continue;
        const arr = map.get(date) || [];
        arr.push({ req, stage, date, isCompleted: !!rec.completedAt });
        map.set(date, arr);
      }
    }
    return map;
  }, [data.requirements, visibleStages]);

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const prevDays = new Date(cursor.year, cursor.month, 0).getDate();

    const list: { ymd: string; day: number; outside: boolean }[] = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevDays - i;
      const pm = cursor.month === 0 ? 11 : cursor.month - 1;
      const py = cursor.month === 0 ? cursor.year - 1 : cursor.year;
      list.push({ ymd: toYMD(py, pm, d), day: d, outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ ymd: toYMD(cursor.year, cursor.month, d), day: d, outside: false });
    }
    while (list.length < 42) {
      const d = list.length - (startWeekday + daysInMonth) + 1;
      const nm = cursor.month === 11 ? 0 : cursor.month + 1;
      const ny = cursor.month === 11 ? cursor.year + 1 : cursor.year;
      list.push({ ymd: toYMD(ny, nm, d), day: d, outside: true });
    }
    return list;
  }, [cursor]);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const jumpToday = () => {
    const [y, m] = today.split('-').map(Number);
    setCursor({ year: y, month: m - 1 });
    setSelectedDay(today);
  };

  const selectedEvents = eventsByDate.get(selectedDay) || [];

  return (
    <div className="calendar-layout">
      <div className="calendar-card">
        <div className="calendar-header">
          <div className="calendar-nav">
            <button type="button" className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="上個月">
              <ChevronLeft size={17} />
            </button>
            <div className="calendar-month-label">
              {cursor.year} 年 {cursor.month + 1} 月
            </div>
            <button type="button" className="icon-btn" onClick={() => shiftMonth(1)} aria-label="下個月">
              <ChevronRight size={17} />
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={jumpToday}>
              今天
            </button>
          </div>

          <div className="chip-select-wrap">
            {MILESTONE_ORDER.map((stage) => {
              const meta = MILESTONE_META[stage];
              const active = visibleStages[stage];
              return (
                <button
                  key={stage}
                  type="button"
                  className={`chip-toggle ${active ? 'selected' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: meta.colorVar,
                          background: meta.bgVar,
                          color: meta.colorVar,
                        }
                      : undefined
                  }
                  onClick={() =>
                    setVisibleStages((prev) => ({
                      ...prev,
                      [stage]: !prev[stage],
                    }))
                  }
                >
                  <span className="tag-dot" style={{ background: meta.colorVar }} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="calendar-weekdays">
          {WEEKDAYS.map((w) => (
            <div key={w} className="calendar-weekday">
              {w}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {cells.map((cell) => {
            const events = eventsByDate.get(cell.ymd) || [];
            const isToday = cell.ymd === today;
            const isSelected = cell.ymd === selectedDay;
            const isDragOver = dragOverYmd === cell.ymd;

            return (
              <div
                key={cell.ymd}
                className={`cal-cell ${cell.outside ? 'outside' : ''} ${isToday ? 'today' : ''} ${
                  isSelected ? 'selected' : ''
                } ${isDragOver ? 'cal-drag-over' : ''}`}
                onClick={() => setSelectedDay(cell.ymd)}
                onDragOver={(e) => {
                  if (dragEvent) {
                    e.preventDefault();
                    if (dragOverYmd !== cell.ymd) setDragOverYmd(cell.ymd);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverYmd === cell.ymd) setDragOverYmd(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragEvent) {
                    onRescheduleMilestone(dragEvent.reqId, dragEvent.stage, cell.ymd);
                    setSelectedDay(cell.ymd);
                  }
                  setDragEvent(null);
                  setDragOverYmd(null);
                }}
              >
                <div className="cal-day-row">
                  <span className="cal-day-num">{cell.day}</span>
                </div>
                {events.slice(0, 3).map((ev) => {
                  const meta = MILESTONE_META[ev.stage];
                  return (
                    <div
                      key={`${ev.req.id}-${ev.stage}`}
                      className="cal-event-pill"
                      draggable={!ev.isCompleted}
                      onDragStart={(e) => {
                        e.stopPropagation();
                        setDragEvent({ reqId: ev.req.id, stage: ev.stage });
                      }}
                      onDragEnd={() => {
                        setDragEvent(null);
                        setDragOverYmd(null);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDay(cell.ymd);
                        onSelectReq(ev.req);
                      }}
                      style={{
                        background: meta.bgVar,
                        color: meta.colorVar,
                      }}
                      title={`${ev.req.code} · ${meta.label}${ev.isCompleted ? '（已完成）' : '（可拖曳改期）'}`}
                    >
                      {ev.isCompleted && <Check size={10} strokeWidth={3} style={{ flexShrink: 0 }} />}
                      <span className="mono" style={{ fontSize: '0.64rem', fontWeight: 600 }}>
                        {meta.short}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.req.code}</span>
                    </div>
                  );
                })}
                {events.length > 3 && (
                  <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)', paddingLeft: 4 }}>
                    +{events.length - 3}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Side Panel */}
      <aside className="cal-side-panel">
        <div className="cal-side-title">
          <div>
            <div className="mono" style={{ fontSize: '0.96rem', fontWeight: 700 }}>
              {selectedDay}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {selectedEvents.length} 個節點（未完成可拖曳改期）
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onQuickAddOnDate(selectedDay)}
            title="於此日期建立需求"
          >
            <Plus size={14} />
            <span>新增</span>
          </button>
        </div>

        {selectedEvents.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '20px 0', textAlign: 'center' }}>
            當日無排定里程碑
          </div>
        ) : (
          <div className="cal-side-list">
            {selectedEvents.map((ev) => {
              const meta = MILESTONE_META[ev.stage];
              return (
                <div
                  key={`${ev.req.id}-${ev.stage}`}
                  className="cal-side-item"
                  onClick={() => onSelectReq(ev.req)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: 4,
                        background: meta.bgVar,
                        color: meta.colorVar,
                      }}
                    >
                      {meta.label}
                      {ev.isCompleted ? ' ✓' : ''}
                    </span>
                    <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {ev.req.code}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {ev.req.title}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
