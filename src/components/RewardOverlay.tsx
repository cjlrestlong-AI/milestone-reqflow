import { Flame, X } from 'lucide-react';
import type { AchievementToastItem, FloatingXp } from '../types';
import { AchievementIcon } from './AchievementIcon';

interface RewardOverlayProps {
  floatingXps: FloatingXp[];
  combo: number;
  toasts: AchievementToastItem[];
  onDismissToast: (id: string) => void;
}

export function RewardOverlay({
  floatingXps,
  combo,
  toasts,
  onDismissToast,
}: RewardOverlayProps) {
  return (
    <>
      <div className="floating-xp-layer" aria-hidden="true">
        {floatingXps.map((item) => (
          <div
            key={item.id}
            className={`floating-xp ${item.isGrand ? 'grand' : ''}`}
            style={{ left: item.x, top: item.y }}
          >
            +{item.amount} XP{item.label ? ` · ${item.label}` : ''}
          </div>
        ))}
      </div>

      {combo >= 2 && (
        <div key={combo} className="combo-pill" role="status">
          <Flame size={16} color="#F59E0B" fill="#F59E0B" />
          <span className="mono">{combo}x</span>
          <span>連擊推進</span>
        </div>
      )}

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="ach-toast">
            <div className={`ach-emblem tier-${t.achievement.tier}`} style={{ width: 40, height: 40, borderRadius: 10 }}>
              <AchievementIcon name={t.achievement.icon} size={19} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--gold)', letterSpacing: '0.04em' }}>
                成就解鎖 · +{t.achievement.xp} XP
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {t.achievement.title}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {t.achievement.subtitle}
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => onDismissToast(t.id)}
              aria-label="關閉通知"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
