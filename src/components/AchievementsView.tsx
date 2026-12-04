import { ACHIEVEMENT_DEFS, getLevelInfo } from '../data/seed';
import type { AchievementTier, AppData } from '../types';
import { getAchievementProgress } from '../utils/achievements';
import { AchievementIcon } from './AchievementIcon';

interface AchievementsViewProps {
  data: AppData;
}

const TIER_LABEL: Record<AchievementTier, string> = {
  bronze: '銅徽',
  silver: '銀徽',
  gold: '金徽',
  platinum: '鉑金',
};

export function AchievementsView({ data }: AchievementsViewProps) {
  const levelInfo = getLevelInfo(data.stats.xp);
  const unlockedMap = data.stats.unlockedAchievements;
  const unlockedCount = Object.keys(unlockedMap).length;
  const prodCount = data.requirements.filter((r) => !!r.milestones.PROD.completedAt).length;

  const r = 30;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - levelInfo.progress);

  return (
    <div>
      <div className="ach-hero">
        <div className="ach-hero-left">
          <div className="ach-hero-ring">
            <svg viewBox="0 0 72 72" style={{ width: 72, height: 72, transform: 'rotate(-90deg)' }}>
              <circle className="level-ring-track" cx="36" cy="36" r={r} style={{ strokeWidth: 5 }} />
              <circle
                className="level-ring-fill"
                cx="36"
                cy="36"
                r={r}
                style={{ strokeWidth: 5 }}
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="level-ring-num" style={{ fontSize: '1.25rem' }}>
              {levelInfo.level}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--gold)', letterSpacing: '0.04em' }}>
              LEVEL {levelInfo.level}
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 4 }}>{levelInfo.title}</div>
            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {levelInfo.currentXp} / {levelInfo.nextLevelXp} XP（總計 {levelInfo.totalXp} XP）
            </div>
          </div>
        </div>

        <div className="ach-hero-stats">
          <div className="ach-stat-box">
            <div className="ach-stat-val">
              {unlockedCount}/{ACHIEVEMENT_DEFS.length}
            </div>
            <div className="ach-stat-lbl">已解鎖徽章</div>
          </div>
          <div className="ach-stat-box">
            <div className="ach-stat-val">{prodCount}</div>
            <div className="ach-stat-lbl">正式投產數</div>
          </div>
          <div className="ach-stat-box">
            <div className="ach-stat-val">{data.stats.maxCombo}x</div>
            <div className="ach-stat-lbl">最高連擊</div>
          </div>
        </div>
      </div>

      <div className="ach-grid">
        {ACHIEVEMENT_DEFS.map((def) => {
          const unlockedAt = unlockedMap[def.id];
          const isUnlocked = !!unlockedAt;
          const progressVal = isUnlocked ? def.target : Math.min(def.target, getAchievementProgress(data, def.id));
          const pct = Math.min(100, Math.round((progressVal / def.target) * 100));

          return (
            <div key={def.id} className={`ach-card ${isUnlocked ? 'unlocked' : 'locked'}`}>
              <div className={`ach-emblem tier-${def.tier}`}>
                <AchievementIcon name={def.icon} size={22} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{def.title}</span>
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: 4,
                      background: isUnlocked ? 'var(--gold-bg)' : 'var(--bg-subtle)',
                      color: isUnlocked ? 'var(--gold)' : 'var(--text-muted)',
                    }}
                  >
                    {TIER_LABEL[def.tier]} · +{def.xp}
                  </span>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                  {def.subtitle}
                </div>

                {isUnlocked ? (
                  <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 8 }}>
                    解鎖於 {unlockedAt.slice(0, 10)}
                  </div>
                ) : (
                  <div>
                    <div className="ach-progress-bar">
                      <div className="ach-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mono" style={{ fontSize: '0.69rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      {progressVal} / {def.target}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
