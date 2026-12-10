import {
  Award,
  BarChart3,
  CalendarDays,
  Download,
  FileSpreadsheet,
  ListChecks,
  Moon,
  SlidersHorizontal,
  Sun,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import logoMarkDark from '../assets/logo-mark.png';
import logoMarkLight from '../assets/logo-mark-black.png';
import { getLevelInfo } from '../data/seed';
import type { ViewTab } from '../types';

interface SidebarProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  reqCount: number;
  showcaseCount: number;
  trashCount: number;
  unlockedCount: number;
  totalAchievements: number;
  xp: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onExport: () => void;
  onImport: () => void;
  onExportCsv: () => void;
  onImportCsv: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  reqCount,
  showcaseCount,
  trashCount,
  unlockedCount,
  totalAchievements,
  xp,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  onExport,
  onImport,
  onExportCsv,
  onImportCsv,
}: SidebarProps) {
  const levelInfo = getLevelInfo(xp);
  const r = 18;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - levelInfo.progress);

  const navItems: { id: ViewTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'requirements', label: '需求清單', icon: <ListChecks size={18} />, badge: String(reqCount) },
    { id: 'calendar', label: '月曆排程', icon: <CalendarDays size={18} /> },
    { id: 'analytics', label: '數據分析', icon: <BarChart3 size={18} /> },
    {
      id: 'showcase',
      label: '3D 展示櫃',
      icon: <Trophy size={18} />,
      badge: showcaseCount > 0 ? String(showcaseCount) : undefined,
    },
    { id: 'parameters', label: '參數管理', icon: <SlidersHorizontal size={18} /> },
    {
      id: 'achievements',
      label: '成就殿堂',
      icon: <Award size={18} />,
      badge: `${unlockedCount}/${totalAchievements}`,
    },
    {
      id: 'trash',
      label: '回收箱',
      icon: <Trash2 size={18} />,
      badge: trashCount > 0 ? String(trashCount) : undefined,
    },
  ];

  return (
    <aside className="sidebar" aria-label="主導覽">
      <div className="sidebar-brand">
        <img
          src={theme === 'dark' ? logoMarkDark : logoMarkLight}
          alt="股票組需求管理 Logo"
          className="brand-logo-img"
        />
        <div className="brand-text">
          <div className="brand-name">股票組需求管理</div>
          <div className="brand-sub">Milestone 工作台</div>
        </div>
      </div>

      <nav className="nav-list">
        {navItems.map((item) => (
          <button
            key={item.id}
            id={`nav-${item.id}`}
            type="button"
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            {item.icon}
            <span className="nav-label">{item.label}</span>
            {item.badge && <span className="nav-badge">{item.badge}</span>}
          </button>
        ))}
      </nav>

      <button
        type="button"
        className="level-card"
        onClick={() => onSelectTab('achievements')}
        title="查看等級與成就"
      >
        <div className="level-ring-wrap">
          <svg className="level-ring-svg" viewBox="0 0 44 44">
            <circle className="level-ring-track" cx="22" cy="22" r={r} />
            <circle
              className="level-ring-fill"
              cx="22"
              cy="22"
              r={r}
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="level-ring-num">{levelInfo.level}</span>
        </div>
        <div className="level-info">
          <div className="level-title">
            Lv.{levelInfo.level} {levelInfo.title}
          </div>
          <div className="level-xp">
            {levelInfo.currentXp} / {levelInfo.nextLevelXp} XP
          </div>
        </div>
      </button>

      <div className="sidebar-data-row">
        <button type="button" className="sidebar-mini-btn" onClick={onExportCsv} title="匯出 Excel / CSV 報表">
          <FileSpreadsheet size={13} />
          <span>匯出 CSV</span>
        </button>
        <button type="button" className="sidebar-mini-btn" onClick={onImportCsv} title="從 CSV 批次匯入需求">
          <Upload size={13} />
          <span>匯入 CSV</span>
        </button>
      </div>

      <div className="sidebar-footer">
        <button
          id="toggle-theme-btn"
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'light' ? '切換深色模式' : '切換淺色模式'}
          aria-label="切換深淺色主題"
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>
        <button
          id="toggle-sound-btn"
          type="button"
          className="icon-btn"
          onClick={onToggleMute}
          title={muted ? '開啟獎勵音效' : '靜音獎勵音效'}
          aria-label="切換音效"
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onExport}
          title="匯出 JSON 完整備份"
          aria-label="匯出 JSON 備份"
        >
          <Download size={17} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onImport}
          title="還原 JSON 備份"
          aria-label="還原 JSON 備份"
        >
          <Upload size={17} />
        </button>
      </div>
    </aside>
  );
}
