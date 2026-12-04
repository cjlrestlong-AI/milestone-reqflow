import { useMemo, useState } from 'react';
import { ArchiveRestore, Award, Camera, Check, Flame, Sparkles, Sun, SunDim } from 'lucide-react';
import { MILESTONE_META, MILESTONE_ORDER, type AppData, type Requirement } from '../types';
import { daysBetweenYMD } from '../utils/momentum';

interface ShowcaseViewProps {
  data: AppData;
  onSelectReq: (req: Requirement) => void;
  onToggleArchive: (reqId: string) => void;
  onOpenHonorCard: (req: Requirement) => void;
}

function ShowcaseCard3D({
  req,
  editionIndex,
  data,
  spotlightOn,
  onSelect,
  onToggleArchive,
  onOpenHonorCard,
}: {
  req: Requirement;
  editionIndex: number;
  data: AppData;
  spotlightOn: boolean;
  onSelect: () => void;
  onToggleArchive: () => void;
  onOpenHonorCard: () => void;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 35, hover: false });

  const isHigh = req.priority === 'HIGH';
  const isArchived = !!req.archivedAt;
  const leadUnit = data.leadUnits.find((u) => u.id === req.leadUnitId)?.name || '未指定';
  const reqUnit = data.requestingUnits.find((u) => u.id === req.requestingUnitId)?.name || '未指定';
  const systems = data.systems.filter((s) => req.systemIds.includes(s.id));
  const prodDate = req.milestones.PROD.completedAt || '';
  const propDate = req.milestones.PROPOSED.completedAt || '';
  const cycleDays = propDate && prodDate ? Math.max(1, daysBetweenYMD(propDate, prodDate)) : null;

  const onTimeDiff =
    prodDate && req.milestones.PROD.plannedDate
      ? daysBetweenYMD(prodDate, req.milestones.PROD.plannedDate)
      : null;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 18;
    const rx = (0.5 - py) * 14;
    setTilt({ rx, ry, mx: Math.round(px * 100), my: Math.round(py * 100), hover: true });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 35, hover: false });
  };

  const editionNo = String(editionIndex + 1).padStart(3, '0');

  return (
    <div className={`showcase-pedestal ${spotlightOn ? 'spot-on' : 'spot-dim'} ${isHigh ? 'tier-gold' : 'tier-silver'}`}>
      {/* Overhead museum spotlight fixture + volumetric light cone */}
      <div className="showcase-lamp-rig" aria-hidden="true">
        <div className="showcase-lamp-head" />
        <div className="showcase-light-beam" />
      </div>

      {/* 3D Acrylic Display Frame */}
      <div
        className="showcase-frame-stage"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div
          className={`showcase-case-3d ${isHigh ? 'case-gold' : 'case-silver'} ${tilt.hover ? 'is-hovering' : ''}`}
          style={
            {
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(${tilt.hover ? 14 : 0}px)`,
              '--mx': `${tilt.mx}%`,
              '--my': `${tilt.my}%`,
            } as React.CSSProperties
          }
          onClick={onSelect}
        >
          {/* Glass acrylic specular sheen & cursor glare */}
          <div className="showcase-glass-glare" aria-hidden="true" />
          <div className="showcase-bevel-edge" aria-hidden="true" />

          {/* Top collector slab header */}
          <div className="showcase-slab-header">
            <div className="showcase-slab-grade">
              <Award size={13} />
              <span>{isHigh ? 'GOLD EDITION · 高優典藏' : req.priority === 'MEDIUM' ? 'SILVER EDITION · 中優典藏' : 'CLASSIC EDITION'}</span>
            </div>
            <span className="showcase-slab-serial mono">NO.{editionNo}</span>
          </div>

          {/* Inner encased collector card */}
          <div className={`showcase-inner-card ${isHigh ? 'inner-gold' : ''}`}>
            <div className="showcase-card-top">
              {req.code && <span className="showcase-code mono">{req.code}</span>}
              {onTimeDiff !== null && onTimeDiff >= 0 && (
                <span className="showcase-ontime-pill">
                  <Sparkles size={11} />
                  {onTimeDiff > 0 ? `提前 ${onTimeDiff} 天` : '準時達標'}
                </span>
              )}
              {isArchived && <span className="showcase-archived-dot">已入庫</span>}
            </div>

            <h3 className="showcase-card-title">{req.title}</h3>

            <div className="showcase-sys-row">
              {systems.map((s) => (
                <span key={s.id} className="showcase-sys-tag">
                  <span className="tag-dot" style={{ background: s.color }} />
                  {s.code}
                </span>
              ))}
              <span className="showcase-unit-txt">
                {reqUnit} → {leadUnit}
              </span>
            </div>

            {/* 4-Stage Gold Engraved Bar */}
            <div className="showcase-stages-bar">
              {MILESTONE_ORDER.map((st) => (
                <div key={st} className="showcase-stage-cell">
                  <div className="showcase-stage-dot">
                    <Check size={10} strokeWidth={3} />
                  </div>
                  <div className="showcase-stage-lbl">{MILESTONE_META[st].short}</div>
                  <div className="showcase-stage-dt mono">
                    {req.milestones[st].completedAt?.slice(5).replace('-', '/') || '—'}
                  </div>
                </div>
              ))}
            </div>

            <div className="showcase-card-meta">
              <span>投產日 <strong className="mono">{prodDate || '—'}</strong></span>
              {cycleDays !== null && (
                <span>歷時 <strong className="mono">{cycleDays} 天</strong></span>
              )}
              <span>備註 <strong className="mono">{req.notes.length}</strong></span>
            </div>
          </div>

          {/* Action bar inside frame footer */}
          <div className="showcase-slab-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="showcase-action-btn primary"
              onClick={onOpenHonorCard}
              title="匯出此需求的榮譽戰績卡 PNG"
            >
              <Camera size={13} />
              <span>榮譽卡 PNG</span>
            </button>
            <button
              type="button"
              className="showcase-action-btn"
              onClick={onToggleArchive}
              title={isArchived ? '移回活躍需求清單' : '封存入庫（從需求清單隱藏，保留在展示櫃）'}
            >
              <ArchiveRestore size={13} />
              <span>{isArchived ? '移回清單' : '封存入庫'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Museum base plinth & engraved brass plaque */}
      <div className="showcase-plinth">
        <div className="showcase-plaque">
          <span className="mono">LAUNCHED {prodDate || 'COMPLETED'}</span>
          <span className="showcase-plaque-sep">·</span>
          <span>{leadUnit}</span>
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
      {/* Gallery Header with Spotlight Control */}
      <div className="showcase-hero">
        <div className="showcase-hero-left">
          <div className="showcase-eyebrow">
            <Flame size={13} />
            <span>HALL OF FAME · 榮譽典藏展示櫃</span>
          </div>
          <h2 className="showcase-title">已投產戰績 3D 展示殿堂</h2>
          <p className="showcase-desc">
            每一筆完成投產的需求都值得被裱框收藏。移動滑鼠欣賞 3D 壓克力陳列框折射與箔卡光澤，也可將已投產項目「封存入庫」，讓日常清單保持清爽。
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
                僅看已封存 ({archivedCount})
              </button>
            </div>
            <button
              type="button"
              className={`showcase-spot-btn ${spotlightOn ? 'active' : ''}`}
              onClick={() => setSpotlightOn((s) => !s)}
              title="切換展廳聚焦燈效果"
            >
              {spotlightOn ? <Sun size={14} /> : <SunDim size={14} />}
              <span>{spotlightOn ? '聚焦燈：開啟' : '聚焦燈：柔和'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Museum Display Grid */}
      {displayed.length === 0 ? (
        <div className="showcase-empty">
          <Award size={36} strokeWidth={1.6} />
          <div className="showcase-empty-title">
            {filter === 'archived_only' ? '尚未有封存入庫的典藏卡片' : '尚無已投產的需求卡片'}
          </div>
          <div className="showcase-empty-sub">
            {filter === 'archived_only'
              ? '點擊任一已投產卡片上的「封存入庫」，即可將它收入專屬展示櫃並保持需求清單清爽。'
              : '完成需求的「投產」節點後，卡片就會自動登上這座 3D 聚焦燈展示櫃！'}
          </div>
        </div>
      ) : (
        <div className="showcase-grid">
          {displayed.map((req, idx) => (
            <ShowcaseCard3D
              key={req.id}
              req={req}
              editionIndex={idx}
              data={data}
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
