import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  Clock,
  Copy,
  Flame,
  GripVertical,
  Kanban,
  LayoutList,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Radar,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MILESTONE_META,
  MILESTONE_ORDER,
  type AppData,
  type MilestoneStage,
  type Priority,
  type Requirement,
  type SortDir,
  type SortField,
} from '../types';
import { getCompletedCount, getNextStage } from '../utils/achievements';
import { computeFocusRadar, getWorkdayRemarkStreak } from '../utils/momentum';
import { MilestoneStepper } from './MilestoneStepper';

interface RequirementsViewProps {
  data: AppData;
  recentlyUnlockedKey: string | null;
  recentlyProdId: string | null;
  onAdvanceMilestone: (reqId: string, stage: MilestoneStage, cx: number, cy: number) => void;
  onUndoMilestone: (reqId: string, stage: MilestoneStage) => void;
  onUpdateMilestoneDates: (
    reqId: string,
    stage: MilestoneStage,
    patch: { plannedDate?: string; completedAt?: string | null }
  ) => void;
  onSelectReq: (req: Requirement) => void;
  onEditReq: (req: Requirement) => void;
  onPatchReq: (reqId: string, patch: Partial<Requirement>) => void;
  onDuplicateReq: (reqId: string) => void;
  onDeleteReq: (reqId: string) => void;
  onToggleArchive?: (reqId: string) => void;
  onOpenHonorCard?: (req: Requirement) => void;
  onReorderReqs: (orderedIds: string[]) => void;
  onOpenNew: () => void;
}

type StageFilter = 'ALL' | 'PENDING' | MilestoneStage;
type ViewMode = 'list' | 'board';
type InlineField =
  | 'priority'
  | 'requestingUnitId'
  | 'leadUnitId'
  | 'coUnitIds'
  | 'systemIds'
  | 'tagIds'
  | `date:${MilestoneStage}`;

const PRIO_WEIGHT: Record<Priority, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
const PRIO_LABEL: Record<Priority, string> = {
  HIGH: '高優先',
  MEDIUM: '中優先',
  LOW: '低優先',
};

const BOARD_COLS: {
  key: 'PENDING' | MilestoneStage;
  title: string;
  dotColor: string;
  completedTarget: number;
}[] = [
  { key: 'PENDING', title: '待提出', dotColor: 'var(--text-muted)', completedTarget: 0 },
  { key: 'PROPOSED', title: '需求提出', dotColor: 'var(--stage-proposed)', completedTarget: 1 },
  { key: 'SIT', title: 'SIT 完成', dotColor: 'var(--stage-sit)', completedTarget: 2 },
  { key: 'UAT', title: 'UAT 完成', dotColor: 'var(--stage-uat)', completedTarget: 3 },
  { key: 'PROD', title: '已投產', dotColor: 'var(--stage-prod)', completedTarget: 4 },
];

export function RequirementsView({
  data,
  recentlyUnlockedKey,
  recentlyProdId,
  onAdvanceMilestone,
  onUndoMilestone,
  onUpdateMilestoneDates,
  onSelectReq,
  onEditReq,
  onPatchReq,
  onDuplicateReq,
  onDeleteReq,
  onToggleArchive,
  onOpenHonorCard,
  onReorderReqs,
  onOpenNew,
}: RequirementsViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [bulkEdit, setBulkEdit] = useState(false);
  const [inlinePicker, setInlinePicker] = useState<{ reqId: string; field: InlineField } | null>(null);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL');
  const [systemFilter, setSystemFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [tagFilter, setTagFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('order');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId && !inlinePicker) return;
    const close = () => {
      setOpenMenuId(null);
      setInlinePicker(null);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuId, inlinePicker]);

  // Kanban drag-advance state
  const [boardDragReq, setBoardDragReq] = useState<Requirement | null>(null);
  const [boardHoverCol, setBoardHoverCol] = useState<number | null>(null);

  const unitMap = useMemo(() => {
    const m = new Map<string, string>();
    [...data.requestingUnits, ...data.leadUnits, ...data.coUnits].forEach((u) => m.set(u.id, u.name));
    return m;
  }, [data.requestingUnits, data.leadUnits, data.coUnits]);

  const sysMap = useMemo(() => new Map(data.systems.map((s) => [s.id, s])), [data.systems]);
  const tagMap = useMemo(() => new Map(data.tags.map((t) => [t.id, t])), [data.tags]);

  const activeReqs = useMemo(
    () => data.requirements.filter((r) => !r.deletedAt && !r.archivedAt),
    [data.requirements]
  );

  const radar = useMemo(() => computeFocusRadar(activeReqs), [activeReqs]);

  const stageCounts = useMemo(() => {
    const counts = { PROPOSED: 0, SIT: 0, UAT: 0, PROD: 0 };
    for (const r of activeReqs) {
      const done = getCompletedCount(r);
      if (done === 4) counts.PROD++;
      else if (done === 3) counts.UAT++;
      else if (done === 2) counts.SIT++;
      else counts.PROPOSED++;
    }
    return counts;
  }, [activeReqs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeReqs
      .filter((r) => {
        if (stageFilter !== 'ALL') {
          const done = getCompletedCount(r);
          if (stageFilter === 'PROD' && done !== 4) return false;
          if (stageFilter === 'UAT' && done !== 3) return false;
          if (stageFilter === 'SIT' && done !== 2) return false;
          if (stageFilter === 'PROPOSED' && done > 1) return false;
        }
        if (systemFilter !== 'ALL' && !r.systemIds.includes(systemFilter)) return false;
        if (
          unitFilter !== 'ALL' &&
          r.requestingUnitId !== unitFilter &&
          r.leadUnitId !== unitFilter &&
          !r.coUnitIds.includes(unitFilter)
        ) {
          return false;
        }
        if (tagFilter !== 'ALL' && !r.tagIds.includes(tagFilter)) return false;
        if (q) {
          const matchCode = r.code.toLowerCase().includes(q);
          const matchTitle = r.title.toLowerCase().includes(q);
          const matchNote = r.notes.some((n) => n.content.toLowerCase().includes(q));
          const matchTag = r.tagIds.some((tid) => tagMap.get(tid)?.name.toLowerCase().includes(q));
          if (!matchCode && !matchTitle && !matchNote && !matchTag) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        switch (sortField) {
          case 'order':
            return (a.order - b.order) * dir;
          case 'code':
            return a.code.localeCompare(b.code, undefined, { numeric: true }) * dir;
          case 'stage':
            return (getCompletedCount(a) - getCompletedCount(b)) * dir;
          case 'prodDate': {
            const da = a.milestones.PROD.plannedDate || '9999-99-99';
            const db = b.milestones.PROD.plannedDate || '9999-99-99';
            return da.localeCompare(db) * dir;
          }
          case 'priority':
            return (PRIO_WEIGHT[b.priority] - PRIO_WEIGHT[a.priority]) * dir;
          case 'createdAt':
            return a.createdAt.localeCompare(b.createdAt) * dir;
          default:
            return 0;
        }
      });
  }, [data.requirements, search, stageFilter, systemFilter, unitFilter, tagFilter, sortField, sortDir, tagMap]);

  const handlePointerDragStart = (e: React.PointerEvent<HTMLDivElement>, dragId: string) => {
    if (e.button !== 0) return;
    const container = listRef.current;
    const card = e.currentTarget.closest('.req-card') as HTMLElement | null;
    if (!container || !card) return;
    e.preventDefault();
    e.stopPropagation();

    const startRect = card.getBoundingClientRect();
    const startY = e.clientY;
    const offsetY = e.clientY - startRect.top;

    let started = false;
    let placeholder: HTMLDivElement | null = null;
    let currentTop = startRect.top;
    let targetTop = startRect.top;
    let lastSwapTime = 0;
    let dragRaf = 0;
    let dwellTarget: HTMLElement | null = null;
    let dwellStart = 0;

    const DAMPING_LERP = 0.28;
    const DWELL_MS = 65;
    const SWAP_COOLDOWN = 130;

    const flipDisplace = (moveFn: () => void) => {
      const siblings = Array.from(
        container.querySelectorAll('.req-card:not(.is-dragging-ghost)')
      ) as HTMLElement[];
      const before = new Map(siblings.map((el) => [el, el.getBoundingClientRect().top]));
      moveFn();
      siblings.forEach((el) => {
        const prevTop = before.get(el) ?? 0;
        const nextTop = el.getBoundingClientRect().top;
        const dy = prevTop - nextTop;
        if (Math.abs(dy) > 0.5) {
          el.style.transition = 'none';
          el.style.transform = `translateY(${dy}px)`;
          el.getBoundingClientRect();
          el.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
          el.style.transform = 'translateY(0)';
        }
      });
    };

    const startDrag = () => {
      started = true;
      document.body.classList.add('is-reordering');

      placeholder = document.createElement('div');
      placeholder.className = 'req-drop-placeholder';
      placeholder.style.height = `${startRect.height}px`;
      placeholder.innerHTML = '<span>放開以置於此處</span>';

      card.parentNode?.insertBefore(placeholder, card);
      card.classList.add('is-dragging-ghost');
      card.style.left = `${startRect.left}px`;
      card.style.top = `${startRect.top}px`;
      card.style.width = `${startRect.width}px`;
      card.style.transform = 'scale(1.015)';

      const step = () => {
        currentTop += (targetTop - currentTop) * DAMPING_LERP;
        card.style.top = `${currentTop}px`;

        const now = performance.now();
        if (placeholder && now - lastSwapTime > SWAP_COOLDOWN) {
          const ghostCenterY = currentTop + startRect.height / 2;
          const siblings = Array.from(
            container.querySelectorAll('.req-card:not(.is-dragging-ghost)')
          ) as HTMLElement[];
          let candidate: HTMLElement | null = null;
          let direction: 'before' | 'after' | null = null;

          for (const sib of siblings) {
            const r = sib.getBoundingClientRect();
            const isBelow = (placeholder.compareDocumentPosition(sib) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
            if (isBelow && ghostCenterY > r.top + r.height * 0.62) {
              candidate = sib;
              direction = 'after';
              break;
            }
            if (!isBelow && ghostCenterY < r.top + r.height * 0.38) {
              candidate = sib;
              direction = 'before';
              break;
            }
          }

          if (candidate && direction) {
            if (dwellTarget !== candidate) {
              dwellTarget = candidate;
              dwellStart = now;
            } else if (now - dwellStart >= DWELL_MS) {
              const targetEl = candidate;
              const dir = direction;
              flipDisplace(() => {
                if (placeholder) {
                  if (dir === 'after') targetEl.after(placeholder);
                  else targetEl.before(placeholder);
                }
              });
              lastSwapTime = now;
              dwellTarget = null;
            }
          } else {
            dwellTarget = null;
          }
        }
        dragRaf = requestAnimationFrame(step);
      };
      dragRaf = requestAnimationFrame(step);
    };

    const onMove = (ev: PointerEvent) => {
      if (!started) {
        if (Math.abs(ev.clientY - startY) < 5) return;
        startDrag();
      }
      targetTop = ev.clientY - offsetY;
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (!started || !placeholder) return;

      cancelAnimationFrame(dragRaf);
      document.body.classList.remove('is-reordering');

      const finalRect = placeholder.getBoundingClientRect();
      card.style.transition =
        'top 210ms cubic-bezier(0.22, 1, 0.36, 1), transform 210ms cubic-bezier(0.22, 1, 0.36, 1)';
      card.style.top = `${finalRect.top}px`;
      card.style.transform = 'scale(1)';

      window.setTimeout(() => {
        const domIds: string[] = [];
        Array.from(container.children).forEach((ch) => {
          if (ch === placeholder) domIds.push(dragId);
          else if (ch.classList.contains('req-card') && !ch.classList.contains('is-dragging-ghost')) {
            const rid = (ch as HTMLElement).dataset.reqId;
            if (rid) domIds.push(rid);
          }
        });
        placeholder?.remove();
        card.classList.remove('is-dragging-ghost');
        card.removeAttribute('style');

        const remaining = data.requirements.map((r) => r.id).filter((id) => !domIds.includes(id));
        setSortField('order');
        setSortDir('asc');
        onReorderReqs([...domIds, ...remaining]);
      }, 215);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleBoardDrop = (targetCompletedCount: number, e: React.DragEvent) => {
    e.preventDefault();
    if (!boardDragReq) return;
    const current = getCompletedCount(boardDragReq);
    if (targetCompletedCount === current + 1) {
      const stageToComplete = MILESTONE_ORDER[current];
      onAdvanceMilestone(boardDragReq.id, stageToComplete, e.clientX, e.clientY);
    } else if (targetCompletedCount === current - 1 && current > 0) {
      const stageToUndo = MILESTONE_ORDER[current - 1];
      onUndoMilestone(boardDragReq.id, stageToUndo);
    }
    setBoardDragReq(null);
    setBoardHoverCol(null);
  };

  const hasRadarAlerts =
    radar.prodThisWeek.length > 0 ||
    radar.upcomingStages.length > 0 ||
    radar.stalledHigh.length > 0 ||
    radar.onFireReqs.length > 0;

  return (
    <div>
      {/* Today Focus / Countdown Radar Banner */}
      {hasRadarAlerts && (
        <div className="focus-radar-bar" role="region" aria-label="今日焦點雷達">
          <div className="focus-radar-title">
            <Radar size={14} />
            <span>今日焦點雷達</span>
          </div>
          <div className="focus-radar-chips">
            {radar.onFireReqs.map(({ req, streak }) => (
              <button
                key={`fire-${req.id}`}
                type="button"
                className="radar-chip chip-fire"
                onClick={() => onSelectReq(req)}
                title="點擊檢視此燃燒推進中的需求"
              >
                <Flame size={12} />
                <span>
                  {req.code || req.title.slice(0, 10)} 連續推進 <strong>{streak}</strong> 個工作天
                </span>
              </button>
            ))}
            {radar.prodThisWeek.length > 0 && (
              <button
                type="button"
                className="radar-chip chip-prod"
                onClick={() => onSelectReq(radar.prodThisWeek[0])}
                title={radar.prodThisWeek.map((r) => r.title).join('、')}
              >
                <Sparkles size={12} />
                <span>
                  本週即將投產 <strong>{radar.prodThisWeek.length}</strong> 筆
                </span>
              </button>
            )}
            {radar.upcomingStages.slice(0, 2).map(({ req, stage, daysLeft }) => (
              <button
                key={`up-${req.id}-${stage}`}
                type="button"
                className="radar-chip chip-soon"
                onClick={() => onSelectReq(req)}
              >
                <Clock size={12} />
                <span>
                  {req.code || req.title.slice(0, 9)} {MILESTONE_META[stage].short}{' '}
                  <strong>{daysLeft < 0 ? `已逾期 ${Math.abs(daysLeft)} 天` : daysLeft === 0 ? '今天到期' : `剩 ${daysLeft} 天`}</strong>
                </span>
              </button>
            ))}
            {radar.stalledHigh.slice(0, 2).map(({ req, idleDays }) => (
              <button
                key={`stall-${req.id}`}
                type="button"
                className="radar-chip chip-warn"
                onClick={() => onSelectReq(req)}
              >
                <AlertTriangle size={12} />
                <span>
                  高優靜止 {idleDays} 天：{req.code || req.title.slice(0, 10)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact 4-stage quick summary strip */}
      <div className="stage-strip">
        {(
          [
            { key: 'PROPOSED', label: '需求提出', color: 'var(--stage-proposed)', count: stageCounts.PROPOSED },
            { key: 'SIT', label: 'SIT 階段', color: 'var(--stage-sit)', count: stageCounts.SIT },
            { key: 'UAT', label: 'UAT 階段', color: 'var(--stage-uat)', count: stageCounts.UAT },
            { key: 'PROD', label: '已投產', color: 'var(--stage-prod)', count: stageCounts.PROD },
          ] as const
        ).map((s) => (
          <button
            key={s.key}
            type="button"
            className={`stage-stat ${stageFilter === s.key ? 'active' : ''}`}
            onClick={() => setStageFilter((prev) => (prev === s.key ? 'ALL' : s.key))}
          >
            <span className="stage-stat-label">
              <span className="stage-dot" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="stage-stat-count">{s.count}</span>
          </button>
        ))}
      </div>

      {/* Filter, Search, Sort & Dual View Toolbar */}
      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            id="req-search-input"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋編號、名稱、備註、標籤..."
          />
        </div>

        <select
          className="select filter-select"
          value={systemFilter}
          onChange={(e) => setSystemFilter(e.target.value)}
          aria-label="篩選開發系統"
        >
          <option value="ALL">全部系統</option>
          {data.systems.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} · {s.name}
            </option>
          ))}
        </select>

        <select
          className="select filter-select"
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          aria-label="篩選單位"
        >
          <option value="ALL">全部單位</option>
          <optgroup label="需求單位">
            {data.requestingUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="主辦單位">
            {data.leadUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="協辦單位">
            {data.coUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </optgroup>
        </select>

        <select
          className="select filter-select"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          aria-label="篩選標籤"
        >
          <option value="ALL">全部標籤</option>
          {data.tags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <div className="sort-group">
          <select
            className="select filter-select"
            value={sortField}
            onChange={(e) => setSortField(e.target.value as SortField)}
            aria-label="排序依據"
          >
            <option value="order">自訂排序</option>
            <option value="code">需求編號</option>
            <option value="stage">里程碑進度</option>
            <option value="prodDate">預計投產日</option>
            <option value="priority">優先級</option>
            <option value="createdAt">建立時間</option>
          </select>
          <button
            type="button"
            className="icon-btn"
            style={{ border: '1px solid var(--border-hairline)', background: 'var(--bg-surface)' }}
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            title={sortDir === 'asc' ? '升冪排序' : '降冪排序'}
            aria-label="切換升降冪"
          >
            {sortDir === 'asc' ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
          </button>

          <div className="pill-group" role="tablist" aria-label="檢視模式">
            <button
              id="view-list-btn"
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              className={`pill-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="條列卡片"
            >
              <LayoutList size={14} />
              <span>條列</span>
            </button>
            <button
              id="view-board-btn"
              type="button"
              role="tab"
              aria-selected={viewMode === 'board'}
              className={`pill-btn ${viewMode === 'board' ? 'active' : ''}`}
              onClick={() => {
                setViewMode('board');
                setBulkEdit(false);
                setInlinePicker(null);
              }}
              title="看板分欄"
            >
              <Kanban size={14} />
              <span>看板</span>
            </button>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${bulkEdit ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setBulkEdit((prev) => {
                const next = !prev;
                if (next) setViewMode('list');
                setInlinePicker(null);
                return next;
              });
            }}
            title="切換全頁面快速編輯模式"
          >
            {bulkEdit ? <Check size={13} /> : <Pencil size={13} />}
            <span>{bulkEdit ? '完成編輯' : '全頁編輯'}</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
            找不到符合條件的需求
          </div>
          <div style={{ fontSize: '0.82rem', marginBottom: 14 }}>
            調整篩選條件，或新增一筆需求開始推進里程碑
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenNew}>
            新增需求
          </button>
        </div>
      ) : viewMode === 'list' || bulkEdit ? (
        /* List View */
        <div className="req-list" ref={listRef}>
          {filtered.map((req) => {
            const isProd = !!req.milestones.PROD.completedAt;
            const reqUnitName = unitMap.get(req.requestingUnitId);
            const leadUnitName = unitMap.get(req.leadUnitId);
            const coCount = req.coUnitIds.length;
            const hasOpenPopover = openMenuId === req.id || inlinePicker?.reqId === req.id;

            const togglePicker = (e: React.MouseEvent, field: InlineField) => {
              e.stopPropagation();
              setOpenMenuId(null);
              setInlinePicker((prev) => (prev?.reqId === req.id && prev.field === field ? null : { reqId: req.id, field }));
            };

            const renderPickerPop = (field: InlineField) => {
              if (!inlinePicker || inlinePicker.reqId !== req.id || inlinePicker.field !== field) return null;
              return (
                <div className="inline-picker-pop" onClick={(e) => e.stopPropagation()}>
                  {field === 'priority' &&
                    (['HIGH', 'MEDIUM', 'LOW'] as Priority[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`inline-picker-opt ${req.priority === k ? 'selected' : ''}`}
                        onClick={() => {
                          onPatchReq(req.id, { priority: k });
                          setInlinePicker(null);
                        }}
                      >
                        <span>{PRIO_LABEL[k]}</span>
                        {req.priority === k && <Check size={13} />}
                      </button>
                    ))}
                  {field === 'requestingUnitId' && (
                    <>
                      <button
                        type="button"
                        className={`inline-picker-opt ${!req.requestingUnitId ? 'selected' : ''}`}
                        onClick={() => {
                          onPatchReq(req.id, { requestingUnitId: '' });
                          setInlinePicker(null);
                        }}
                      >
                        <span>未指定</span>
                        {!req.requestingUnitId && <Check size={13} />}
                      </button>
                      {data.requestingUnits.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          className={`inline-picker-opt ${req.requestingUnitId === u.id ? 'selected' : ''}`}
                          onClick={() => {
                            onPatchReq(req.id, { requestingUnitId: u.id });
                            setInlinePicker(null);
                          }}
                        >
                          <span>{u.name}</span>
                          {req.requestingUnitId === u.id && <Check size={13} />}
                        </button>
                      ))}
                    </>
                  )}
                  {field === 'leadUnitId' && (
                    <>
                      <button
                        type="button"
                        className={`inline-picker-opt ${!req.leadUnitId ? 'selected' : ''}`}
                        onClick={() => {
                          onPatchReq(req.id, { leadUnitId: '' });
                          setInlinePicker(null);
                        }}
                      >
                        <span>未指定</span>
                        {!req.leadUnitId && <Check size={13} />}
                      </button>
                      {data.leadUnits.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          className={`inline-picker-opt ${req.leadUnitId === u.id ? 'selected' : ''}`}
                          onClick={() => {
                            onPatchReq(req.id, { leadUnitId: u.id });
                            setInlinePicker(null);
                          }}
                        >
                          <span>{u.name}</span>
                          {req.leadUnitId === u.id && <Check size={13} />}
                        </button>
                      ))}
                    </>
                  )}
                  {field === 'coUnitIds' &&
                    data.coUnits.map((u) => {
                      const on = req.coUnitIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          className={`inline-picker-opt ${on ? 'selected' : ''}`}
                          onClick={() =>
                            onPatchReq(req.id, {
                              coUnitIds: on ? req.coUnitIds.filter((x) => x !== u.id) : [...req.coUnitIds, u.id],
                            })
                          }
                        >
                          <span>{u.name}</span>
                          {on && <Check size={13} />}
                        </button>
                      );
                    })}
                  {field === 'systemIds' &&
                    data.systems.map((s) => {
                      const on = req.systemIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`inline-picker-opt ${on ? 'selected' : ''}`}
                          onClick={() =>
                            onPatchReq(req.id, {
                              systemIds: on ? req.systemIds.filter((x) => x !== s.id) : [...req.systemIds, s.id],
                            })
                          }
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="tag-dot" style={{ background: s.color }} />
                            {s.code} · {s.name}
                          </span>
                          {on && <Check size={13} />}
                        </button>
                      );
                    })}
                  {field === 'tagIds' &&
                    data.tags.map((t) => {
                      const on = req.tagIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`inline-picker-opt ${on ? 'selected' : ''}`}
                          onClick={() =>
                            onPatchReq(req.id, {
                              tagIds: on ? req.tagIds.filter((x) => x !== t.id) : [...req.tagIds, t.id],
                            })
                          }
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="tag-dot" style={{ background: t.color }} />
                            {t.name}
                          </span>
                          {on && <Check size={13} />}
                        </button>
                      );
                    })}
                </div>
              );
            };

            const streak = getWorkdayRemarkStreak(req);

            return (
              <article
                key={req.id}
                data-req-id={req.id}
                className={`req-card prio-${req.priority} ${isProd ? 'is-prod' : ''} ${
                  streak.isOnFire ? 'is-on-fire' : ''
                } ${hasOpenPopover ? 'menu-open' : ''} ${recentlyProdId === req.id ? 'just-prod' : ''}`}
              >
                <div className="card-foil-clip">
                  <span className={`corner-ribbon ribbon-${req.priority}`}>{PRIO_LABEL[req.priority]}</span>
                  {streak.isOnFire && (
                    <div className="card-fire-aura" aria-hidden="true">
                      <span className="fire-base-glow" />
                      <span className="fire-lick f1" />
                      <span className="fire-lick f2" />
                      <span className="fire-lick f3" />
                      <span className="fire-lick f4" />
                      <span className="fire-lick f5" />
                      <span className="fire-spark s1" />
                      <span className="fire-spark s2" />
                      <span className="fire-spark s3" />
                      <span className="fire-spark s4" />
                    </div>
                  )}
                </div>
                <div className="req-left">
                  <div
                    className="drag-handle"
                    title="按住拖曳調整排序"
                    onPointerDown={(e) => handlePointerDragStart(e, req.id)}
                  >
                    <GripVertical size={15} />
                  </div>

                  {bulkEdit ? (
                    <div className="req-info" style={{ cursor: 'default' }}>
                      <div className="req-head" style={{ gap: 5 }}>
                        <span className="inline-picker-wrap">
                          <button
                            type="button"
                            className={`inline-trigger ${inlinePicker?.reqId === req.id && inlinePicker.field === 'priority' ? 'active' : ''}`}
                            onClick={(e) => togglePicker(e, 'priority')}
                          >
                            {PRIO_LABEL[req.priority]} ▾
                          </button>
                          {renderPickerPop('priority')}
                        </span>
                        <input
                          className="inline-code-input"
                          value={req.code}
                          placeholder="選填編號"
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => onPatchReq(req.id, { code: e.target.value })}
                        />
                        {req.systemIds.map((sid) => {
                          const sys = sysMap.get(sid);
                          if (!sys) return null;
                          return (
                            <button
                              key={sid}
                              type="button"
                              className="sys-pill"
                              style={{ cursor: 'pointer' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onPatchReq(req.id, { systemIds: req.systemIds.filter((x) => x !== sid) });
                              }}
                              title="點擊移除此系統"
                            >
                              <span className="tag-dot" style={{ background: sys.color }} />
                              {sys.code} <span style={{ opacity: 0.55 }}>×</span>
                            </button>
                          );
                        })}
                        <span className="inline-picker-wrap">
                          <button
                            type="button"
                            className={`inline-trigger ${inlinePicker?.reqId === req.id && inlinePicker.field === 'systemIds' ? 'active' : ''}`}
                            onClick={(e) => togglePicker(e, 'systemIds')}
                          >
                            + 系統
                          </button>
                          {renderPickerPop('systemIds')}
                        </span>
                      </div>
                      <input
                        className="inline-title-input"
                        value={req.title}
                        placeholder="輸入需求名稱..."
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onPatchReq(req.id, { title: e.target.value })}
                      />
                      <div className="req-meta-row" style={{ gap: 6 }}>
                        <span className="inline-picker-wrap">
                          <button
                            type="button"
                            className={`inline-trigger ${inlinePicker?.reqId === req.id && inlinePicker.field === 'requestingUnitId' ? 'active' : ''}`}
                            onClick={(e) => togglePicker(e, 'requestingUnitId')}
                          >
                            需：{reqUnitName || '未指定'} ▾
                          </button>
                          {renderPickerPop('requestingUnitId')}
                        </span>
                        <span className="inline-picker-wrap">
                          <button
                            type="button"
                            className={`inline-trigger ${inlinePicker?.reqId === req.id && inlinePicker.field === 'leadUnitId' ? 'active' : ''}`}
                            onClick={(e) => togglePicker(e, 'leadUnitId')}
                          >
                            主：{leadUnitName || '未指定'} ▾
                          </button>
                          {renderPickerPop('leadUnitId')}
                        </span>
                        <span className="inline-picker-wrap">
                          <button
                            type="button"
                            className={`inline-trigger ${inlinePicker?.reqId === req.id && inlinePicker.field === 'coUnitIds' ? 'active' : ''}`}
                            onClick={(e) => togglePicker(e, 'coUnitIds')}
                          >
                            協：{coCount > 0 ? `${coCount} 單位` : '無'} ▾
                          </button>
                          {renderPickerPop('coUnitIds')}
                        </span>
                        {req.tagIds.map((tid) => {
                          const tag = tagMap.get(tid);
                          if (!tag) return null;
                          return (
                            <button
                              key={tid}
                              type="button"
                              className="tag-chip"
                              style={{ cursor: 'pointer' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onPatchReq(req.id, { tagIds: req.tagIds.filter((x) => x !== tid) });
                              }}
                              title={`點擊移除「${tag.name}」`}
                            >
                              <span className="tag-dot" style={{ background: tag.color }} />
                              {tag.name} <span style={{ opacity: 0.55 }}>×</span>
                            </button>
                          );
                        })}
                        <span className="inline-picker-wrap">
                          <button
                            type="button"
                            className={`inline-trigger ${inlinePicker?.reqId === req.id && inlinePicker.field === 'tagIds' ? 'active' : ''}`}
                            onClick={(e) => togglePicker(e, 'tagIds')}
                          >
                            + 標籤
                          </button>
                          {renderPickerPop('tagIds')}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="req-info" onClick={() => onSelectReq(req)}>
                      <div className="req-head">
                        {req.code && <span className="req-code">{req.code}</span>}
                        {streak.isOnFire && (
                          <span className="fire-streak-badge" title={`連續 ${streak.streak} 個工作日有備註推進`}>
                            <Flame size={11} />
                            <span>連推 {streak.streak} 天</span>
                          </span>
                        )}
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
                      </div>
                      <h3 className="req-title">{req.title}</h3>
                      <div className="req-meta-row">
                        {reqUnitName && <span>需：{reqUnitName}</span>}
                        {leadUnitName && (
                          <>
                            <span className="meta-sep">·</span>
                            <span>主：{leadUnitName}</span>
                          </>
                        )}
                        {coCount > 0 && (
                          <>
                            <span className="meta-sep">·</span>
                            <span>協：{coCount} 單位</span>
                          </>
                        )}
                        {req.tagIds.map((tid) => {
                          const tag = tagMap.get(tid);
                          if (!tag) return null;
                          return (
                            <span key={tid} className="tag-chip">
                              <span className="tag-dot" style={{ background: tag.color }} />
                              {tag.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <MilestoneStepper
                  req={req}
                  recentlyUnlockedKey={recentlyUnlockedKey}
                  onAdvance={onAdvanceMilestone}
                  onUndo={onUndoMilestone}
                  bulkEdit={bulkEdit}
                  openDateStage={
                    inlinePicker?.reqId === req.id && inlinePicker.field.startsWith('date:')
                      ? (inlinePicker.field.slice(5) as MilestoneStage)
                      : null
                  }
                  onToggleDateStage={(e, stage) => togglePicker(e, `date:${stage}`)}
                  onUpdateStageDate={(stage, patch) => onUpdateMilestoneDates(req.id, stage, patch)}
                />

                <div className="req-actions">
                  <button
                    type="button"
                    className="note-count-btn"
                    onClick={() => onSelectReq(req)}
                    title="檢視詳情與備註"
                  >
                    <MessageSquare size={13} />
                    <span>{req.notes.length}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId((prev) => (prev === req.id ? null : req.id));
                    }}
                    title="更多操作"
                    aria-label="更多操作"
                  >
                    <MoreHorizontal size={15} />
                  </button>
                  {openMenuId === req.id && (
                    <div className="action-popover" onClick={(e) => e.stopPropagation()}>
                      {isProd && onOpenHonorCard && (
                        <button
                          type="button"
                          className="popover-item"
                          onClick={() => {
                            setOpenMenuId(null);
                            onOpenHonorCard(req);
                          }}
                        >
                          <Camera size={13} />
                          <span>榮譽投產卡 PNG</span>
                        </button>
                      )}
                      {isProd && onToggleArchive && (
                        <button
                          type="button"
                          className="popover-item"
                          onClick={() => {
                            setOpenMenuId(null);
                            onToggleArchive(req.id);
                          }}
                        >
                          <Archive size={13} />
                          <span>封存入 3D 展示櫃</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="popover-item"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDuplicateReq(req.id);
                        }}
                      >
                        <Copy size={13} />
                        <span>複製需求</span>
                      </button>
                      <button
                        type="button"
                        className="popover-item"
                        onClick={() => {
                          setOpenMenuId(null);
                          onEditReq(req);
                        }}
                      >
                        <Pencil size={13} />
                        <span>編輯需求</span>
                      </button>
                      <button
                        type="button"
                        className="popover-item danger"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDeleteReq(req.id);
                        }}
                      >
                        <Trash2 size={13} />
                        <span>移入回收箱</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Kanban Board View (5 Strictly Sequential Columns) */
        <div className="kanban-board">
          {BOARD_COLS.map((col) => {
            const colReqs = filtered.filter((r) => getCompletedCount(r) === col.completedTarget);
            const draggedCurrent = boardDragReq ? getCompletedCount(boardDragReq) : null;
            const isValidDrop =
              draggedCurrent !== null &&
              (col.completedTarget === draggedCurrent + 1 || col.completedTarget === draggedCurrent - 1);
            const isInvalidDrop =
              draggedCurrent !== null && col.completedTarget !== draggedCurrent && !isValidDrop;

            return (
              <div
                key={col.key}
                className={`kanban-col ${
                  boardHoverCol === col.completedTarget && isValidDrop ? 'drop-valid' : ''
                } ${isInvalidDrop ? 'drop-invalid' : ''}`}
                onDragOver={(e) => {
                  if (isValidDrop) {
                    e.preventDefault();
                    setBoardHoverCol(col.completedTarget);
                  }
                }}
                onDragLeave={() => {
                  if (boardHoverCol === col.completedTarget) setBoardHoverCol(null);
                }}
                onDrop={(e) => handleBoardDrop(col.completedTarget, e)}
              >
                <div className="kanban-col-head">
                  <span className="kanban-col-title">
                    <span className="stage-dot" style={{ background: col.dotColor }} />
                    {col.title}
                  </span>
                  <span className="kanban-col-count">{colReqs.length}</span>
                </div>

                {colReqs.map((req) => {
                  const nextStage = getNextStage(req);
                  const nextMeta = nextStage ? MILESTONE_META[nextStage] : null;
                  const leadName = unitMap.get(req.leadUnitId);

                  return (
                    <div
                      key={req.id}
                      className={`kanban-card prio-${req.priority} ${recentlyProdId === req.id ? 'just-prod' : ''}`}
                      draggable
                      onDragStart={() => setBoardDragReq(req)}
                      onDragEnd={() => {
                        setBoardDragReq(null);
                        setBoardHoverCol(null);
                      }}
                      onClick={() => onSelectReq(req)}
                    >
                      <div className="card-foil-clip">
                        <span className={`corner-ribbon ribbon-${req.priority}`}>{PRIO_LABEL[req.priority]}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, position: 'relative', zIndex: 2, paddingLeft: 22 }}>
                        {req.code ? <span className="req-code">{req.code}</span> : <span />}
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 22, height: 22 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDuplicateReq(req.id);
                          }}
                          title="一鍵複製為新需求"
                          aria-label="複製需求"
                        >
                          <Copy size={12} />
                        </button>
                      </div>

                      <div className="kanban-card-title">{req.title}</div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {req.systemIds.map((sid) => {
                          const sys = sysMap.get(sid);
                          if (!sys) return null;
                          return (
                            <span key={sid} className="sys-pill" style={{ fontSize: '0.68rem' }}>
                              <span className="tag-dot" style={{ background: sys.color }} />
                              {sys.code}
                            </span>
                          );
                        })}
                        {req.tagIds.slice(0, 2).map((tid) => {
                          const tag = tagMap.get(tid);
                          if (!tag) return null;
                          return (
                            <span key={tid} className="tag-chip" style={{ fontSize: '0.68rem' }}>
                              <span className="tag-dot" style={{ background: tag.color }} />
                              {tag.name}
                            </span>
                          );
                        })}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '0.72rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>{leadName || '未指派主辦'}</span>
                        <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <MessageSquare size={11} />
                          {req.notes.length}
                        </span>
                      </div>

                      {nextStage && nextMeta ? (
                        <button
                          type="button"
                          className="kanban-advance-btn"
                          style={{
                            background: nextMeta.bgVar,
                            color: nextMeta.colorVar,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            onAdvanceMilestone(req.id, nextStage, rect.left + rect.width / 2, rect.top + rect.height / 2);
                          }}
                        >
                          {nextStage === 'PROD' ? <Sparkles size={13} /> : <ArrowRight size={13} />}
                          <span>推進 {nextMeta.label}</span>
                        </button>
                      ) : (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: 'var(--stage-prod)',
                            padding: '4px 0 0',
                          }}
                        >
                          <Check size={13} strokeWidth={2.8} />
                          <span>已投產 {req.milestones.PROD.completedAt?.slice(5)}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
