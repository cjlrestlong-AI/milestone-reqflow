import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArchiveRestore,
  Award,
  Camera,
  Check,
  ExternalLink,
  Flame,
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

const FINISH_LABELS: Record<FinishMode, string> = {
  auto: '自動分級',
  gold: '燙金 Secret',
  silver: '銀箔拉絲',
  pearl: '珠光稜鏡',
  obsidian: '曜石黑金',
};

function resolveFinish(mode: FinishMode, priority: Requirement['priority']): Exclude<FinishMode, 'auto'> {
  if (mode !== 'auto') return mode;
  if (priority === 'HIGH') return 'gold';
  if (priority === 'MEDIUM') return 'silver';
  return 'pearl';
}

function HoloCard3D({
  req,
  editionIndex,
  data,
  finishMode,
  spotlightOn,
  onSelect,
  onToggleArchive,
  onOpenHonorCard,
}: {
  req: Requirement;
  editionIndex: number;
  data: AppData;
  finishMode: FinishMode;
  spotlightOn: boolean;
  onSelect: () => void;
  onToggleArchive: () => void;
  onOpenHonorCard: () => void;
}) {
  const finish = resolveFinish(finishMode, req.priority);
  const [flipped, setFlipped] = useState(false);
  const [hovered, setHovered] = useState(false);

  const rotatorRef = useRef<HTMLDivElement | null>(null);
  const springRef = useRef({
    // current values
    rx: 0,
    ry: 0,
    px: 50,
    py: 50,
    hyp: 0,
    // target values
    trx: 0,
    try: 0,
    tpx: 50,
    tpy: 50,
    thyp: 0,
    // velocities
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

      const el = rotatorRef.current;
      if (el) {
        const bgX = 37 + (s.px / 100) * 26;
        const bgY = 33 + (s.py / 100) * 34;
        const dx = (s.px - 50) / 50; // -1..1
        const dy = (s.py - 50) / 50; // -1..1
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
    s.try = dx * 28; // rich ±14deg horizontal tilt
    s.trx = -dy * 24; // rich ±12deg vertical tilt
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

  const isArchived = !!req.archivedAt;
  const leadUnit = data.leadUnits.find((u) => u.id === req.leadUnitId)?.name || '未指定';
  const reqUnit = data.requestingUnits.find((u) => u.id === req.requestingUnitId)?.name || '未指定';
  const systems = data.systems.filter((s) => req.systemIds.includes(s.id));
  const tags = data.tags.filter((t) => req.tagIds.includes(t.id));
  const prodDate = req.milestones.PROD.completedAt || '';
  const propDate = req.milestones.PROPOSED.completedAt || '';
  const cycleDays = propDate && prodDate ? Math.max(1, daysBetweenYMD(propDate, prodDate)) : null;
  const onTimeDiff =
    prodDate && req.milestones.PROD.plannedDate
      ? daysBetweenYMD(prodDate, req.milestones.PROD.plannedDate)
      : null;
  const editionNo = String(editionIndex + 1).padStart(3, '0');
  const latestNote = req.notes.length > 0 ? req.notes[req.notes.length - 1] : null;

  const gradeBadge =
    finish === 'gold'
      ? 'SECRET GOLD · 高優典藏'
      : finish === 'silver'
        ? 'BRUSHED SILVER · 銀箔典藏'
        : finish === 'pearl'
          ? 'PEARL PRISM · 珠光典藏'
          : 'OBSIDIAN GOLD · 黑金典藏';

  return (
    <div
      className={`holo-bay finish-${finish} ${spotlightOn ? 'spot-on' : 'spot-dim'} ${hovered ? 'is-hovered' : ''}`}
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
        <div
          ref={rotatorRef}
          className={`holo-rotator ${flipped ? 'is-flipped' : ''}`}
          onClick={() => setFlipped((f) => !f)}
          title="移動滑鼠賞析全息箔面與 3D 景深，點擊翻轉查看卡背戰績"
        >
          {/* ================= FRONT FACE ================= */}
          <div className={`holo-face holo-front finish-${finish}`}>
            {/* Metallic card thickness rim glow */}
            <div className="holo-rim-edge" aria-hidden="true" />

            {/* Layer 0: Deep Guilloche & Micro-Texture Substrate */}
            <div className="holo-layer-bg" aria-hidden="true" />

            {/* Layer 1: pokemon-cards-css Multi-Blend Holographic Foil + Sparkle */}
            <div className="holo-shine" aria-hidden="true" />
            <div className="holo-sparkle" aria-hidden="true" />
            <div className="holo-glare" aria-hidden="true" />

            {/* Layer 2: Floating Collector Frame & Artwork Content (Z-parallax) */}
            <div className="holo-front-content">
              {/* Top Collector Slab Header */}
              <div className="holo-top-bar">
                <span className="holo-grade-pill">
                  <Award size={11} />
                  <span>{gradeBadge}</span>
                </span>
                <span className="holo-serial mono">#{editionNo}</span>
              </div>

              {/* Center Emblem Window (True Z-Depth Parallax Emblem) */}
              <div className="holo-emblem-window">
                <div className="holo-emblem-ring outer" />
                <div className="holo-emblem-ring inner" />
                <div className="holo-emblem-core">
                  <Sparkles size={26} strokeWidth={1.8} />
                </div>
                <div className="holo-emblem-caption mono">
                  {req.code || 'MILESTONE'}
                </div>
                {onTimeDiff !== null && onTimeDiff >= 0 && (
                  <span className="holo-ontime-seal">
                    {onTimeDiff > 0 ? `提前 ${onTimeDiff} 天` : '準時達標'}
                  </span>
                )}
              </div>

              {/* Card Title & Systems */}
              <div className="holo-title-block">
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
          <div className={`holo-face holo-back finish-${finish}`}>
            <div className="holo-rim-edge" aria-hidden="true" />
            <div className="holo-glare" aria-hidden="true" />

            <div className="holo-back-content">
              <div className="holo-top-bar">
                <span className="holo-grade-pill">
                  <span>DELIVERY CERTIFICATE · 交付認證卡背</span>
                </span>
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
                  <small>正式投產日</small>
                  <strong className="mono">{prodDate || '—'}</strong>
                </div>
                <div>
                  <small>總交付歷時</small>
                  <strong className="mono">{cycleDays !== null ? `${cycleDays} 天` : '—'}</strong>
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
                  「{latestNote.content.slice(0, 56)}{latestNote.content.length > 56 ? '…' : ''}」
                </div>
              )}

              <div className="holo-front-foot" style={{ marginTop: 'auto' }}>
                <span className="mono">MILESTONE HALL OF FAME</span>
                <span className="holo-flip-hint">
                  <RotateCw size={10} />
                  翻回正面
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Reflective museum floor shadow under floating card */}
        <div className="holo-floor-glow" aria-hidden="true" />
      </div>

      {/* Engraved Brass Pedestal + Quick Controls */}
      <div className="holo-pedestal-base">
        <div className="holo-brass-plaque">
          <span className="mono">NO.{editionNo}</span>
          <span>·</span>
          <span className="mono">{prodDate || 'LAUNCHED'}</span>
          {isArchived && <span className="holo-plaque-tag">已封存</span>}
        </div>
        <div className="holo-bay-actions">
          <button
            type="button"
            className="holo-bay-btn"
            onClick={() => setFlipped((f) => !f)}
            title="翻轉卡片正反面"
          >
            <RotateCw size={12} />
            <span>翻面</span>
          </button>
          <button
            type="button"
            className="holo-bay-btn primary"
            onClick={onOpenHonorCard}
            title="匯出高畫質榮譽投產卡 PNG"
          >
            <Camera size={12} />
            <span>榮譽卡</span>
          </button>
          <button
            type="button"
            className="holo-bay-btn"
            onClick={onToggleArchive}
            title={isArchived ? '移回活躍需求清單' : '封存入庫（從清單隱藏，保留於展示櫃）'}
          >
            <ArchiveRestore size={12} />
            <span>{isArchived ? '移回清單' : '封存入庫'}</span>
          </button>
          <button
            type="button"
            className="holo-bay-btn icon-only"
            onClick={onSelect}
            title="開啟需求詳情抽屜"
            aria-label="開啟需求詳情"
          >
            <ExternalLink size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ShowcaseView({
  data,
  onSelectReq,
  onToggleArchive,
  onOpenHonorCard,
}: ShowcaseViewProps) {
  const [filter, setFilter] = useState<'all_prod' | 'archived_only'>('all_prod');
  const [finishMode, setFinishMode] = useState<FinishMode>('auto');
  const [spotlightOn, setSpotlightOn] = useState(true);

  const allProdReqs = useMemo(
    () =>
      data.requirements
        .filter((r) => !r.deletedAt && !!r.milestones.PROD.completedAt)
        .sort((a, b) => (b.milestones.PROD.completedAt || '').localeCompare(a.milestones.PROD.completedAt || '')),
    [data.requirements]
  );

  const archivedCount = useMemo(() => allProdReqs.filter((r) => !!r.archivedAt).length, [allProdReqs]);
  const highProdCount = useMemo(() => allProdReqs.filter((r) => r.priority === 'HIGH').length, [allProdReqs]);

  const displayed = useMemo(
    () => (filter === 'archived_only' ? allProdReqs.filter((r) => !!r.archivedAt) : allProdReqs),
    [allProdReqs, filter]
  );

  return (
    <div className="showcase-gallery">
      {/* Gallery Header with Finish Switcher & Spotlight Control */}
      <div className="showcase-hero">
        <div className="showcase-hero-left">
          <div className="showcase-eyebrow">
            <Flame size={13} />
            <span>HALL OF FAME · 3D 全息典藏展示櫃</span>
          </div>
          <h2 className="showcase-title">已投產戰績 3D 閃卡殿堂</h2>
          <p className="showcase-desc">
            融合多層 Z 軸立體景深、彈簧物理阻尼與多層全息箔面折射。移動滑鼠賞析金屬流光，點擊卡片即可 180° 翻轉檢視背面交付認證時間軸。
          </p>
        </div>

        <div className="showcase-hero-right">
          <div className="showcase-stat-pills">
            <div className="showcase-stat-pill">
              <span className="mono">{allProdReqs.length}</span>
              <small>已投產典藏</small>
            </div>
            <div className="showcase-stat-pill gold">
              <span className="mono">{highProdCount}</span>
              <small>黃金高優卡</small>
            </div>
            <div className="showcase-stat-pill">
              <span className="mono">{archivedCount}</span>
              <small>已封存入庫</small>
            </div>
          </div>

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

          {/* 4 Collector Foil Finishes Switcher */}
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
            {filter === 'archived_only' ? '尚未有封存入庫的典藏卡片' : '尚無已投產的需求卡片'}
          </div>
          <div className="showcase-empty-sub">
            {filter === 'archived_only'
              ? '點擊任一已投產卡片下方的「封存入庫」，即可將它收入專屬展示櫃並保持需求清單清爽。'
              : '完成需求的「投產」節點後，卡片就會自動登上這座 3D 全息聚焦燈展示櫃！'}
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
              onToggleArchive={() => onToggleArchive(req.id)}
              onOpenHonorCard={() => onOpenHonorCard(req)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
