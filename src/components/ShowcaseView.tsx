import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Flame,
  Info,
  RotateCw,
  Sparkles,
  Sun,
  SunDim,
} from 'lucide-react';
import { MILESTONE_META, MILESTONE_ORDER, type AppData, type Requirement } from '../types';
import { daysBetweenYMD } from '../utils/momentum';

interface ShowcaseViewProps {
  data: AppData;
  onSelectReq: (req: Requirement) => void;
  onToggleArchive: (reqId: string) => void;
  onOpenHonorCard: (req: Requirement) => void;
}

type FinishMode = 'auto' | 'gold' | 'silver' | 'pearl' | 'obsidian';
type CardRank = 'SSS' | 'SS' | 'S' | 'A' | 'B';

interface RankMeta {
  rank: CardRank;
  title: string;
  rule: string;
  defaultFinish: Exclude<FinishMode, 'auto'>;
  reason: string;
}

const RANK_GUIDE: { rank: CardRank; label: string; rule: string }[] = [
  { rank: 'SSS', label: '神速傳說', rule: '≤ 15 天投產' },
  { rank: 'SS', label: '史詩極速', rule: '16–30 天投產' },
  { rank: 'S', label: '精銳迅捷', rule: '31–45 天投產' },
  { rank: 'A', label: '穩健達陣', rule: '46–60 天投產' },
  { rank: 'B', label: '厚積薄發', rule: '> 60 天 / 未記起日' },
];

const FINISH_LABELS: Record<FinishMode, string> = {
  auto: '自動依等級',
  gold: '燙金 Secret',
  silver: '銀箔拉絲',
  pearl: '珠光稜鏡',
  obsidian: '曜石黑金',
};

function computeCardRank(req: Requirement): { meta: RankMeta; cycleDays: number | null } {
  const prodDate = req.milestones.PROD.completedAt;
  const startDate =
    req.milestones.PROPOSED.completedAt ||
    req.milestones.PROPOSED.plannedDate ||
    (req.createdAt ? req.createdAt.slice(0, 10) : '');

  const cycleDays =
    prodDate && startDate ? Math.max(1, daysBetweenYMD(startDate, prodDate)) : null;

  if (cycleDays !== null && cycleDays <= 15) {
    return {
      cycleDays,
      meta: {
        rank: 'SSS',
        title: '神速傳說',
        rule: '≤ 15 天',
        defaultFinish: 'gold',
        reason: `${cycleDays} 天閃電投產`,
      },
    };
  }
  if (cycleDays !== null && cycleDays <= 30) {
    return {
      cycleDays,
      meta: {
        rank: 'SS',
        title: '史詩極速',
        rule: '16–30 天',
        defaultFinish: 'obsidian',
        reason: `${cycleDays} 天極速交付`,
      },
    };
  }
  if (cycleDays !== null && cycleDays <= 45) {
    return {
      cycleDays,
      meta: {
        rank: 'S',
        title: '精銳迅捷',
        rule: '31–45 天',
        defaultFinish: 'silver',
        reason: `${cycleDays} 天精準落地`,
      },
    };
  }
  if (cycleDays !== null && cycleDays <= 60) {
    return {
      cycleDays,
      meta: {
        rank: 'A',
        title: '穩健達陣',
        rule: '46–60 天',
        defaultFinish: 'pearl',
        reason: `${cycleDays} 天穩健達標`,
      },
    };
  }
  return {
    cycleDays,
    meta: {
      rank: 'B',
      title: '厚積薄發',
      rule: '> 60 天',
      defaultFinish: 'silver',
      reason: cycleDays !== null ? `${cycleDays} 天深耕完竣` : '正式投產典藏',
    },
  };
}

function HoloCard3D({
  req,
  editionIndex,
  data,
  finishMode,
  spotlightOn,
  onSelect,
  onOpenHonorCard,
}: {
  req: Requirement;
  editionIndex: number;
  data: AppData;
  finishMode: FinishMode;
  spotlightOn: boolean;
  onSelect: () => void;
  onOpenHonorCard: () => void;
}) {
  const { meta: rankMeta, cycleDays } = useMemo(() => computeCardRank(req), [req]);
  const finish = finishMode === 'auto' ? rankMeta.defaultFinish : finishMode;
  const [flipped, setFlipped] = useState(false);
  const [hovered, setHovered] = useState(false);

  const tiltRef = useRef<HTMLDivElement | null>(null);
  const springRef = useRef({
    rx: 0,
    ry: 0,
    px: 50,
    py: 50,
    hyp: 0,
    trx: 0,
    try: 0,
    tpx: 50,
    tpy: 50,
    thyp: 0,
    vrx: 0,
    vry: 0,
    raf: 0,
    running: false,
  });

  const startSpringLoop = () => {
    const s = springRef.current;
    if (s.running) return;
    s.running = true;

    const tick = () => {
      const stiffness = 0.14;
      const damping = 0.72;

      s.vrx = (s.vrx + (s.trx - s.rx) * stiffness) * damping;
      s.vry = (s.vry + (s.try - s.ry) * stiffness) * damping;
      s.rx += s.vrx;
      s.ry += s.vry;

      s.px += (s.tpx - s.px) * 0.18;
      s.py += (s.tpy - s.py) * 0.18;
      s.hyp += (s.thyp - s.hyp) * 0.18;

      const el = tiltRef.current;
      if (el) {
        const bgX = 37 + (s.px / 100) * 26;
        const bgY = 33 + (s.py / 100) * 34;
        const dx = (s.px - 50) / 50;
        const dy = (s.py - 50) / 50;
        el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
        el.style.setProperty('--px', `${s.px.toFixed(1)}%`);
        el.style.setProperty('--py', `${s.py.toFixed(1)}%`);
        el.style.setProperty('--bg-x', `${bgX.toFixed(1)}%`);
        el.style.setProperty('--bg-y', `${bgY.toFixed(1)}%`);
        el.style.setProperty('--hyp', s.hyp.toFixed(3));
        el.style.setProperty('--dx', dx.toFixed(3));
        el.style.setProperty('--dy', dy.toFixed(3));
      }

      const settled =
        Math.abs(s.trx - s.rx) < 0.04 &&
        Math.abs(s.try - s.ry) < 0.04 &&
        Math.abs(s.vrx) < 0.04 &&
        Math.abs(s.vry) < 0.04 &&
        Math.abs(s.thyp - s.hyp) < 0.005;

      if (settled) {
        s.running = false;
        s.raf = 0;
        return;
      }
      s.raf = requestAnimationFrame(tick);
    };

    s.raf = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const s = springRef.current;
    return () => {
      if (s.raf) cancelAnimationFrame(s.raf);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const dx = x - 0.5;
    const dy = y - 0.5;
    const hyp = Math.min(1, Math.hypot(dx * 2, dy * 2));

    const s = springRef.current;
    s.try = dx * 28;
    s.trx = -dy * 24;
    s.tpx = x * 100;
    s.tpy = y * 100;
    s.thyp = hyp;
    if (!hovered) setHovered(true);
    startSpringLoop();
  };

  const handlePointerLeave = () => {
    const s = springRef.current;
    s.trx = 0;
    s.try = 0;
    s.tpx = 50;
    s.tpy = 50;
    s.thyp = 0;
    setHovered(false);
    startSpringLoop();
  };

  const leadUnit = data.leadUnits.find((u) => u.id === req.leadUnitId)?.name || '未指定';
  const reqUnit = data.requestingUnits.find((u) => u.id === req.requestingUnitId)?.name || '未指定';
  const systems = data.systems.filter((s) => req.systemIds.includes(s.id));
  const tags = data.tags.filter((t) => req.tagIds.includes(t.id));
  const prodDate = req.milestones.PROD.completedAt || '';
  const onTimeDiff =
    prodDate && req.milestones.PROD.plannedDate
      ? daysBetweenYMD(prodDate, req.milestones.PROD.plannedDate)
      : null;
  const editionNo = String(editionIndex + 1).padStart(3, '0');
  const latestNote = req.notes.length > 0 ? req.notes[req.notes.length - 1] : null;

  return (
    <div
      className={`holo-bay rank-${rankMeta.rank} finish-${finish} ${spotlightOn ? 'spot-on' : 'spot-dim'} ${hovered ? 'is-hovered' : ''}`}
    >
      {/* Overhead museum track lamp + volumetric spotlight cone */}
      <div className="holo-lamp-rig" aria-hidden="true">
        <div className="holo-lamp-housing">
          <div className="holo-lamp-bulb" />
        </div>
        <div className="holo-light-cone" />
      </div>

      {/* 3D Perspective Stage */}
      <div
        className="holo-stage"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {/* Outer layer: real-time spring tilt (zero transition lag) */}
        <div ref={tiltRef} className="holo-tilt-layer">
          {/* Inner layer: true bidirectional 0deg <-> 180deg smooth 3D flip */}
          <div
            className={`holo-flip-layer ${flipped ? 'is-flipped' : ''}`}
            onClick={() => setFlipped((f) => !f)}
            title="點擊可雙向翻轉卡片正反面"
          >
            {/* ================= FRONT FACE ================= */}
            <div className={`holo-face holo-front rank-${rankMeta.rank} finish-${finish}`}>
              <div className="holo-rim-edge" aria-hidden="true" />
              <div className="holo-layer-bg" aria-hidden="true" />
              <div className="holo-shine" aria-hidden="true" />
              <div className="holo-sparkle" aria-hidden="true" />
              <div className="holo-glare" aria-hidden="true" />

              <div className="holo-front-content">
                {/* Top Rank Crest + Edition Serial */}
                <div className="holo-top-bar">
                  <div className={`holo-rank-badge rank-${rankMeta.rank}`}>
                    <span className="holo-rank-letters mono">{rankMeta.rank}</span>
                    <span className="holo-rank-sub">{rankMeta.title}</span>
                  </div>
                  <span className="holo-serial mono">#{editionNo}</span>
                </div>

                {/* Center Collector Emblem Window (Deep Parallax Showcase Core) */}
                <div className="holo-emblem-window">
                  <div className="holo-emblem-ring outer" />
                  <div className="holo-emblem-ring inner" />
                  <div className={`holo-emblem-core rank-${rankMeta.rank}`}>
                    {rankMeta.rank === 'SSS' ? (
                      <span className="holo-core-rank mono">SSS</span>
                    ) : (
                      <Sparkles size={24} strokeWidth={1.9} />
                    )}
                  </div>
                  <div className="holo-emblem-caption mono">
                    {rankMeta.reason}
                  </div>
                  {onTimeDiff !== null && onTimeDiff >= 0 && (
                    <span className="holo-ontime-seal">
                      {onTimeDiff > 0 ? `提前 ${onTimeDiff} 天` : '準時達標'}
                    </span>
                  )}
                </div>

                {/* Card Title & Systems */}
                <div className="holo-title-block">
                  {req.code && <div className="holo-code-line mono">{req.code}</div>}
                  <h3 className="holo-title">{req.title}</h3>
                  <div className="holo-chips-row">
                    {systems.map((s) => (
                      <span key={s.id} className="holo-sys-chip">
                        <span className="tag-dot" style={{ background: s.color }} />
                        {s.code}
                      </span>
                    ))}
                    {tags.slice(0, 2).map((t) => (
                      <span key={t.id} className="holo-tag-chip">
                        {t.name}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 4-Stage Engraved Progress Footer */}
                <div className="holo-stages-strip">
                  {MILESTONE_ORDER.map((st) => (
                    <div key={st} className="holo-st-col">
                      <span className="holo-st-check">
                        <Check size={9} strokeWidth={3.2} />
                      </span>
                      <span className="holo-st-lbl">{MILESTONE_META[st].short}</span>
                      <span className="holo-st-dt mono">
                        {req.milestones[st].completedAt?.slice(5).replace('-', '/') || '—'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="holo-front-foot">
                  <span>{leadUnit}</span>
                  <span className="holo-flip-hint">
                    <RotateCw size={10} />
                    點擊翻面
                  </span>
                </div>
              </div>
            </div>

            {/* ================= BACK FACE (Certificate & Timeline) ================= */}
            <div className={`holo-face holo-back rank-${rankMeta.rank} finish-${finish}`}>
              <div className="holo-rim-edge" aria-hidden="true" />
              <div className="holo-glare" aria-hidden="true" />

              <div className="holo-back-content">
                <div className="holo-top-bar">
                  <div className={`holo-rank-badge rank-${rankMeta.rank}`}>
                    <span className="holo-rank-letters mono">{rankMeta.rank}</span>
                    <span className="holo-rank-sub">交付認證卡背</span>
                  </div>
                  <span className="holo-serial mono">#{editionNo}</span>
                </div>

                <div className="holo-back-title">{req.title}</div>

                <div className="holo-back-meta-grid">
                  <div>
                    <small>需求單位</small>
                    <strong>{reqUnit}</strong>
                  </div>
                  <div>
                    <small>主辦單位</small>
                    <strong>{leadUnit}</strong>
                  </div>
                  <div>
                    <small>實際投產日</small>
                    <strong className="mono">{prodDate || '—'}</strong>
                  </div>
                  <div>
                    <small>交付評級依據</small>
                    <strong className="mono">{cycleDays !== null ? `${cycleDays} 天 (${rankMeta.rank})` : rankMeta.rank}</strong>
                  </div>
                </div>

                <div className="holo-back-timeline">
                  {MILESTONE_ORDER.map((st) => (
                    <div key={st} className="holo-bt-row">
                      <span className="holo-bt-dot" />
                      <span className="holo-bt-name">{MILESTONE_META[st].label}</span>
                      <span className="holo-bt-date mono">{req.milestones[st].completedAt || '—'}</span>
                    </div>
                  ))}
                </div>

                {latestNote && (
                  <div className="holo-back-quote">
                    「{latestNote.content.slice(0, 52)}{latestNote.content.length > 52 ? '…' : ''}」
                  </div>
                )}

                <div className="holo-front-foot" style={{ marginTop: 'auto' }}>
                  <div style={{ display: 'flex', gap: 10 }} onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="holo-back-link" onClick={onSelect}>
                      詳情
                    </button>
                    <button type="button" className="holo-back-link" onClick={onOpenHonorCard}>
                      匯出 PNG
                    </button>
                  </div>
                  <span className="holo-flip-hint">
                    <RotateCw size={10} />
                    翻回正面
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reflective museum floor shadow under floating card */}
        <div className="holo-floor-glow" aria-hidden="true" />
      </div>

      {/* Clean Minimal Brass Plaque ONLY: NO.001 · 2026-12-05 */}
      <div className="holo-plaque-only">
        <span className="mono">NO.{editionNo}</span>
        <span>·</span>
        <span className="mono">{prodDate || 'LAUNCHED'}</span>
      </div>
    </div>
  );
}

export function ShowcaseView({
  data,
  onSelectReq,
  onOpenHonorCard,
}: ShowcaseViewProps) {
  const [filter, setFilter] = useState<'all_prod' | 'archived_only'>('all_prod');
  const [rankFilter, setRankFilter] = useState<'ALL' | CardRank>('ALL');
  const [finishMode, setFinishMode] = useState<FinishMode>('auto');
  const [spotlightOn, setSpotlightOn] = useState(true);

  const allProdReqs = useMemo(
    () =>
      data.requirements
        .filter((r) => !r.deletedAt && !!r.milestones.PROD.completedAt)
        .sort((a, b) => (b.milestones.PROD.completedAt || '').localeCompare(a.milestones.PROD.completedAt || '')),
    [data.requirements]
  );

  const rankCounts = useMemo(() => {
    const counts: Record<CardRank, number> = { SSS: 0, SS: 0, S: 0, A: 0, B: 0 };
    for (const r of allProdReqs) {
      counts[computeCardRank(r).meta.rank] += 1;
    }
    return counts;
  }, [allProdReqs]);

  const archivedCount = useMemo(() => allProdReqs.filter((r) => !!r.archivedAt).length, [allProdReqs]);

  const displayed = useMemo(() => {
    let list = filter === 'archived_only' ? allProdReqs.filter((r) => !!r.archivedAt) : allProdReqs;
    if (rankFilter !== 'ALL') {
      list = list.filter((r) => computeCardRank(r).meta.rank === rankFilter);
    }
    return list;
  }, [allProdReqs, filter, rankFilter]);

  return (
    <div className="showcase-gallery">
      {/* Gallery Header with Rank Legend, Finish Switcher & Spotlight Control */}
      <div className="showcase-hero">
        <div className="showcase-hero-left">
          <div className="showcase-eyebrow">
            <Flame size={13} />
            <span>HALL OF FAME · 3D 全息典藏展示櫃</span>
          </div>
          <h2 className="showcase-title">已投產戰績 3D 閃卡殿堂</h2>
          <p className="showcase-desc">
            依「需求提出 → 實際投產」天數自動授予稀有度評級。移動滑鼠賞析全息流光與景深，點擊卡牌即可雙向 180° 翻轉檢視背面交付認證。
          </p>

          {/* Rank Rule Legend (clickable filter!) */}
          <div className="holo-rank-legend">
            <span className="holo-rank-legend-ico" title="卡牌分級規則：依提出至實際投產歷時自動分級">
              <Info size={12} />
              <span>分級規則：</span>
            </span>
            <button
              type="button"
              className={`holo-rank-chip ${rankFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setRankFilter('ALL')}
            >
              全部 ({allProdReqs.length})
            </button>
            {RANK_GUIDE.map((g) => (
              <button
                key={g.rank}
                type="button"
                className={`holo-rank-chip rank-${g.rank} ${rankFilter === g.rank ? 'active' : ''}`}
                onClick={() => setRankFilter((prev) => (prev === g.rank ? 'ALL' : g.rank))}
                title={`${g.rank} ${g.label}：${g.rule}`}
              >
                <strong className="mono">{g.rank}</strong>
                <span>{g.rule}</span>
                {rankCounts[g.rank] > 0 && <em className="mono">{rankCounts[g.rank]}</em>}
              </button>
            ))}
          </div>
        </div>

        <div className="showcase-hero-right">
          <div className="showcase-controls">
            <div className="showcase-seg">
              <button
                type="button"
                className={filter === 'all_prod' ? 'active' : ''}
                onClick={() => setFilter('all_prod')}
              >
                全部已投產 ({allProdReqs.length})
              </button>
              <button
                type="button"
                className={filter === 'archived_only' ? 'active' : ''}
                onClick={() => setFilter('archived_only')}
              >
                已封存 ({archivedCount})
              </button>
            </div>
            <button
              type="button"
              className={`showcase-spot-btn ${spotlightOn ? 'active' : ''}`}
              onClick={() => setSpotlightOn((s) => !s)}
              title="切換展廳聚焦燈光束"
            >
              {spotlightOn ? <Sun size={14} /> : <SunDim size={14} />}
              <span>{spotlightOn ? '聚焦燈：開啟' : '聚焦燈：柔和'}</span>
            </button>
          </div>

          <div className="holo-finish-bar" role="group" aria-label="箔面材質切換">
            {(Object.keys(FINISH_LABELS) as FinishMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`holo-finish-pill ${finishMode === mode ? 'active' : ''}`}
                onClick={() => setFinishMode(mode)}
              >
                {FINISH_LABELS[mode]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Museum Track Rail */}
      <div className="holo-track-rail" aria-hidden="true" />

      {/* Museum Display Grid */}
      {displayed.length === 0 ? (
        <div className="showcase-empty">
          <Award size={38} strokeWidth={1.6} />
          <div className="showcase-empty-title">
            {rankFilter !== 'ALL'
              ? `尚無 ${rankFilter} 級別的典藏卡牌`
              : filter === 'archived_only'
                ? '尚未有封存入庫的典藏卡片'
                : '尚無已投產的需求卡片'}
          </div>
          <div className="showcase-empty-sub">
            完成需求的「投產」節點後，系統將依交付天數自動授予 SSS / SS / S / A / B 稀有度並登上 3D 展示櫃！
          </div>
        </div>
      ) : (
        <div className="holo-grid">
          {displayed.map((req, idx) => (
            <HoloCard3D
              key={req.id}
              req={req}
              editionIndex={idx}
              data={data}
              finishMode={finishMode}
              spotlightOn={spotlightOn}
              onSelect={() => onSelectReq(req)}
              onOpenHonorCard={() => onOpenHonorCard(req)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
